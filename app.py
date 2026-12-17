import json
import pandas as pd
import streamlit as st
import season
import trends
import europe
from scout import ROOT

st.set_page_config(page_title='BlueScout | Football analytics',layout='wide')
st.sidebar.title('BlueScout')
mode = st.sidebar.radio('View',['Premier League','Compare seasons','Scout Europe'])
year = st.sidebar.selectbox('Season',['2026/27','2025/26','2024/25']) if mode=='Premier League' else '2026/27'
folder = ROOT/'data' if year=='2026/27' else ROOT/'data'/year[:4]
clubs = sorted(pd.read_csv(folder/'teams.csv').club)
if st.session_state.get('chosen') not in clubs:
    st.session_state.chosen='Chelsea'
team=st.sidebar.selectbox('Your club',clubs,key='chosen')
if mode=='Scout Europe':
    mapping = {
        'Arsenal':'Arsenal FC','Bournemouth':'AFC Bournemouth','Brentford':'Brentford FC',
        'Brighton':'Brighton & Hove Albion','Chelsea':'Chelsea FC','Everton':'Everton FC',
        'Fulham':'Fulham FC','Leeds':'Leeds United','Liverpool':'Liverpool FC',
        'Man City':'Manchester City','Man Utd':'Manchester United','Newcastle':'Newcastle United',
        "Nott'm Forest":'Nottingham Forest','Spurs':'Tottenham Hotspur','Sunderland':'Sunderland AFC'
    }
    europe.show(mapping.get(team,team))
elif mode=='Compare seasons':
    meta=json.loads((ROOT/'data/season.json').read_text())
    trends.show(season.current(),meta['gameweek'],team)
else:
    season.show(year,team)
