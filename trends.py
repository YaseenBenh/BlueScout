"""Match equivalent gameweek windows by stable FPL player code."""
import pandas as pd
import streamlit as st
import plotly.express as px
from pathlib import Path
from archive import measures

DATA = Path(__file__).parent/'data'

def matched(current, gw):
    seasons = []
    for year in (2024,2025):
        folder = DATA/str(year)
        weeks = pd.read_csv(folder/'weeks.csv.gz')
        totals = weeks[weeks['round']<=gw].groupby('element')[measures].sum()
        ids = pd.read_csv(folder/'fpl.csv')[['id','code','name']]
        stats = ids.merge(totals,left_on='id',right_index=True,validate='one_to_one')
        stats['season'] = '2024/25' if year==2024 else '2025/26'
        seasons.append(stats.rename(columns={'goals_scored':'goals','expected_goals':'xG','expected_assists':'xA'}))
    seasons.append(current.assign(season='2026/27'))
    data = pd.concat(seasons,ignore_index=True)
    assert not data.duplicated(['season','code']).any()
    data['G+A / 90'] = 90*(data.goals+data.assists)/data.minutes
    data['xGI / 90'] = 90*(data.xG+data.xA)/data.minutes
    return data

def show(current, gw, team):
    st.caption(f'PREMIER LEAGUE   /   GAMEWEEKS 1–{gw}   /   THREE SEASONS')
    st.title('Who improved most?')
    st.write('Compare the same opening gameweeks. Players may have played different numbers of fixtures, so check minutes alongside each rate.')
    data = matched(current,gw)
    names = data.drop_duplicates('code',keep='last').set_index('code').name.sort_values()
    own=current[current.club==team].sort_values('minutes',ascending=False)
    options = own.code.tolist()+[i for i in names.index if i not in set(own.code)]
    code = st.selectbox('Follow a player',options,index=options.index(244851) if 244851 in own.code.values else 0,
                        format_func=lambda x: names[x]+' · '+str(x))
    rows = data[data.code==code].set_index('season')
    st.dataframe(rows[['minutes','goals','assists','G+A / 90','xGI / 90']].round(2),width='stretch')
    st.caption('Only seasons with minutes appear. FPL assist rules can differ across seasons. xGI = expected goals + expected assists.')
    st.subheader('Breakout watchlist')
    role = st.selectbox('Current position',['Forward','Midfielder'])
    floor = st.slider('Minimum minutes in each window',90,1350,450,30)
    metric = st.radio('Measure',['G+A / 90','xGI / 90'],horizontal=True)
    eligible = data[data.minutes>=floor]
    wide = eligible.pivot(index='code',columns='season',values=metric).reindex(columns=['2025/26','2026/27']).dropna()
    wide['Change'] = wide['2026/27']-wide['2025/26']
    right = current[(current.position==role)&(current.club!=team)].set_index('code')[['name','club']]
    ranked = right.join(wide,how='inner').sort_values('Change',ascending=False)
    if ranked.empty:
        st.info('Lower the minutes requirement to see more players.')
        return
    st.caption(f'Change = current rate minus last season’s rate. Players without enough minutes in both windows are excluded. Excludes {team}.')
    top = ranked.head(8).sort_values('Change')
    fig = px.bar(top,x='Change',y='name',orientation='h',labels={'name':'','Change':'Change in '+metric},color_discrete_sequence=['#1749DA'])
    fig.update_layout(height=330,margin=dict(t=5,b=10,l=0,r=10))
    st.plotly_chart(fig,width='stretch')
    st.dataframe(ranked.round(2),hide_index=True,width='stretch')
    st.download_button('Export comparison',ranked.round(3).to_csv(index=False).encode('utf-8-sig'),'trends.csv')
