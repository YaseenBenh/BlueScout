"""Five-league attacking shortlist. All inputs are historical snapshots."""
import pandas as pd
import plotly.express as px
import streamlit as st
from scout import ROOT

def candidates(year=2025, club='Chelsea FC', floor=900):
    data = pd.read_csv(ROOT/'data/europe.csv')
    data['rate'] = 90*(data.goals+data.assists)/data.minutes_played.replace(0,float('nan'))
    data['€M'] = data.market_value_in_eur / 1e6
    prior = data[(data.season==year-1) & (data.minutes_played>=floor)]
    active = data[(data.season==year) & (data.minutes_played>=floor)]
    active = active.merge(prior[['player_id','rate']].rename(columns={'rate':'previous'}),
                          on='player_id',how='left',validate='one_to_one')
    active['gain'] = active.rate-active.previous
    active['percentile'] = 100*active.groupby(['league','sub_position']).rate.rank(pct=True,method='average')
    active['peers'] = active.groupby(['league','sub_position']).rate.transform('count')
    return active[active.club!=club].copy()

def show(club):
    st.caption('EUROPE    /    ATTACKING RECRUITMENT')
    st.title(f'{club} · European shortlist')
    st.write('Search five leagues for productive attackers or players whose output rose between seasons.')
    label = st.sidebar.radio('Scouting season',['2025/26','2024/25'])
    year = int(label[:4])
    leagues = ['Premier League','La Liga','Bundesliga','Serie A','Ligue 1']
    sources = st.sidebar.multiselect('Scouting leagues',leagues,default=leagues)
    role = st.sidebar.selectbox('Role',['Centre-Forward','Left Winger','Right Winger','Attacking Midfield','Second Striker'])
    age = st.sidebar.slider('Maximum age',18,40,23)
    floor = st.sidebar.slider('Minimum minutes per season',300,3000,900,100)
    cap = st.sidebar.slider('Valuation ceiling (€M)',5,200,50,5)
    unpriced = st.sidebar.checkbox('Include unknown valuations separately')
    breakout = year==2025 and st.toggle('Breakout players only',help='Positive change, with the minutes threshold met in both seasons.')
    data = candidates(year,club,floor)
    pool = data[(data.age<=age)&(data.sub_position==role)&data.league.isin(sources)]
    if breakout:
        pool = pool[pool.gain>0]
    rank = 'gain' if breakout else 'rate'
    pool = pool.sort_values([rank,'minutes_played'],ascending=False)
    unknown = pool[~(pool['€M']>0)]
    pool = pool[(pool['€M']>0)&(pool['€M']<=cap)]
    if year==2025 and 'Ligue 1' in sources:
        st.caption('Coverage • Ligue 1 has 305 of 306 matches in this snapshot. All other leagues have full fixture counts.')
    cols=['name','club','league','age','€M','minutes_played','goals','assists','rate','percentile','peers']
    if year==2025:
        cols+=['previous','gain']
    cols+=['date']
    def table(frame):
        return frame[cols].rename(columns={'name':'Player','club':'Club','league':'League','age':'Age','minutes_played':'Minutes','goals':'Goals','assists':'Assists','rate':'G+A/90','previous':'Prior G+A/90','gain':'Change','percentile':'League pct.','peers':'Peer count','date':'Valued on'}).round(2)
    if pool.empty:
        st.info('No priced matches. Widen your filters or add leagues.')
    else:
        lead=pool.iloc[0]
        a,b,c=st.columns(3)
        a.metric('Shortlist',len(pool))
        b.metric('Leagues represented',pool.league.nunique())
        c.metric('Highest gain' if breakout else 'Highest G+A / 90',f'{lead[rank]:.2f}')
        st.info(f"**{lead['name']}** · {lead.club} · {lead.goals} goals and {lead.assists} assists in {lead.minutes_played:,} minutes · €{lead['€M']:g}M estimate")
        fig=px.scatter(pool,x='€M',y=rank,size='minutes_played',color='league',hover_name='name',
                       labels={'€M':'Estimated market value (€M)',rank:'G+A / 90 change' if breakout else 'G+A / 90','minutes_played':'Minutes','league':'League'})
        fig.update_layout(height=340,margin=dict(t=15,b=10,l=0,r=5))
        st.plotly_chart(fig,width='stretch')
        st.dataframe(table(pool),hide_index=True,width='stretch')
        st.download_button('Export rankings',table(pool).to_csv(index=False).encode('utf-8-sig'),'Europe.csv')
        ids=pool.player_id.tolist()
        indexed=pool.set_index('player_id')
        if len(ids)>1:
            left,right=st.columns(2)
            fmt=lambda i:indexed.at[i,'name']+' · '+indexed.at[i,'club']
            one=left.selectbox('Player A',ids,format_func=fmt)
            two=right.selectbox('Player B',ids,index=1,format_func=fmt)
            if one!=two:
                st.table(table(indexed.loc[[one,two]]).set_index('Player').T.astype(str).replace('nan','—'))
    if unpriced:
        st.write('Unknown values • excluded from budget rankings')
        st.dataframe(table(unknown),hide_index=True,width='stretch')
    with st.expander('How to read these numbers'):
        st.write('Rate = 90 × (goals + assists) / minutes. League percentile compares the same position in the same league after the minutes filter, before other filters. Check peer count. Raw rates do not adjust for league strength or penalties. A blank change means insufficient prior minutes or missing history.')
        st.write('Age as of June 30. Valuations use the latest January–June estimate, not a transfer fee. Club and league reflect the last recorded league appearance. Totals include all five leagues for players who moved. Positions are snapshot labels. The selected club is excluded by last club. These are historical scouting leads, not current availability.')
        st.markdown('[Transfermarkt archive via dcaribou](https://github.com/dcaribou/transfermarkt-datasets)')
