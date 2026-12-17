import json
import sqlite3
import pandas as pd
import plotly.express as px
import streamlit as st
from scout import ROOT

def current(folder=ROOT/"data"):
    with sqlite3.connect(':memory:') as db:
        for table in ['fpl','teams']:
            pd.read_csv(folder/(table+'.csv')).to_sql(table,db,index=False)
        players = pd.read_sql_query((ROOT/'season.sql').read_text(),db)
    db.close()
    return players

def show(label,team):
    meta = json.loads((ROOT/'data/season.json').read_text())
    live = label=='2026/27'
    folder = ROOT/'data' if live else ROOT/'data'/label[:4]
    p = current(folder)
    if not live:
        meta = dict(gameweek=38,date="Full season",source='https://github.com/vaastav/Fantasy-Premier-League')
    with st.sidebar:
        role = st.selectbox('FPL position',['Forward','Midfielder'])
        floor = st.slider('Minimum minutes',90, max(900,int(p.minutes.max())),450,30)
        age = st.slider('Maximum age (45 includes unknown)',18,45,25)
        price = st.slider('FPL budget (£m)',4.0,20.0,10.0,0.5)
        metric = st.radio('Rank by',['G+A per 90','Expected G+A per 90'])
        st.caption('Fantasy prices only. No transfer fees or market valuations are inferred.')
    rank = 'ga90' if metric.startswith('G') else 'xgi90'
    side = p[p.position == role]
    home = side[side.club==team].sort_values('minutes',ascending=False)
    pool = side[(side.club!=team) & (side.age.fillna(45)<=age) & (side.minutes>=floor) &
                (side.fantasy_price<=price) & ((side.status!='u') | (not live))].sort_values([rank,'minutes'],ascending=False)
    st.caption(f"PREMIER LEAGUE    /    {label}    /    THROUGH GW {meta['gameweek']}    /    {meta['date']}")
    st.title(f'Who should {team} watch?')
    with st.expander(f'{team} · Squad overview'):
        roster=p[p.club==team].sort_values('minutes',ascending=False)
        st.caption('Season totals for players assigned to this club in the snapshot, including any minutes elsewhere.')
        st.write(f"{len(roster)} players with minutes · {roster.goals.sum()} goals · {roster.assists.sum()} FPL assists")
        st.dataframe(roster[['name','position','age','minutes','goals','assists','ga90','xgi90']].round(2),hide_index=True,width='stretch')
    st.write(f'Compare attacking output across the league. {team} players are reserved for comparison.')
    a,b,c = st.columns(3)
    a.metric('Players with minutes',len(p))
    b.metric('Shortlist',len(pool))
    c.metric(team+' benchmark', f"{home.iloc[0][rank]:.2f}" if len(home) else '—')
    if len(home):
        st.caption(f"Benchmark for {metric} • {home.iloc[0]['name']}, {team}’s most-used {role.lower()} ({home.iloc[0].minutes} minutes).")
    if pool.empty:
        st.info('No qualifying players. Raise the budget or age limit, or reduce the minutes threshold.')
    else:
        top=pool.iloc[0]
        st.info(f"**{top['name']}** leads this selection at {top[rank]:.2f} {metric} over {top.minutes} minutes for {top.club}.")
        fig = px.scatter(pool,x='fantasy_price',y=rank,size='minutes',hover_name='name',
                         hover_data=['club','goals','assists'],labels={'fantasy_price':'FPL price (£m)',rank:metric},
                         color_discrete_sequence=['#1749DA'])
        if len(home):
            fig.add_hline(y=home.iloc[0][rank],line_dash='dot',line_color='#008572',annotation_text=team)
        fig.update_layout(height=330,margin=dict(t=20,b=10,l=0,r=15))
        st.plotly_chart(fig,width='stretch')
        st.caption('Larger circles indicate more minutes played.')
        cols=['name','club','age','minutes','goals','assists','ga90','xgi90','xG','xA','fantasy_price']
        table=pool[cols].round(2).reset_index(drop=True)
        table.columns=['Player','Team','Age','Minutes','Goals','FPL assists','G+A/90','xGI/90','xG','xA','FPL £m']
        table.index+=1
        st.dataframe(table,width='stretch')
        st.download_button('Export shortlist',table.to_csv(index_label='Rank').encode('utf-8-sig'),'BlueScout_'+label.replace('/','_')+'.csv','text/csv')
        st.subheader('Head to head')
        both=pd.concat([pool,home]).set_index('id')
        ids=both.index.tolist()
        def label(i):
            return both.at[i,'name']+' · '+both.at[i,'club']
        left,right=st.columns(2)
        first=left.selectbox('Player A',ids,format_func=label)
        second=right.selectbox('Player B',ids,index=len(pool) if len(home) else min(1,len(ids)-1),format_func=label)
        if first!=second:
            pair=both.loc[[first,second],cols[3:]].T
            pair.columns=[label(first),label(second)]
            pair.index=table.columns[3:]
            st.table(pair.round(2))
    with st.expander('Data notes'):
        st.write('G+A/90 = (goals + FPL assists) × 90 ÷ minutes. Expected G+A/90 uses expected goals and expected assists instead. Small samples can inflate either rate. FPL assists can differ from official league assists. In 2026/27, players marked unavailable (u) are excluded from the shortlist. Other availability flags are retained. Club and prices reflect the snapshot. Historical age is measured on June 30 after the season. Stats may include previous clubs.')
        st.markdown('[Source: FPL data]('+meta['source']+') • Snapshot, refreshed manually.')
