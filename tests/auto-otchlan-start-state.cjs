const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const core=fs.readFileSync(path.join(__dirname,'../sources/auto-otchlan/core.js'),'utf8');
const {createState,consume,confirmAbyssMainState,abyssPendingRewards}=new Function(core+';return {createState,consume,confirmAbyssMainState,abyssPendingRewards}')();
const main={match_main:{status:1,matches_cur:108,matches_min:0,season:20,warnings_max:9,warnings_cur:0}};
let state=createState();consume(state,main,'alpha:1',1);assert.equal(state.phase,null,'unsolicited data does not interpret season status as matchmaking');confirmAbyssMainState(state,main);assert.equal(state.phase,0,'successful explicit main request resolves the idle state');
for(const phase of [0,1,2,3,4,5]){state=createState();state.phase=phase;confirmAbyssMainState(state,main);assert.equal(state.phase,phase,'known phase is preserved');}
for(const response of [{},{match_profile:{}},{...main,e:'error'},{...main,error:'Not ready'},{match_main:[]}]){state=createState();confirmAbyssMainState(state,response);assert.equal(state.phase,null,'invalid main response cannot authorize joining');}
const daily_stages=Object.fromEntries([6,9,12,15].map((points_max,id)=>[id,{id,points_cur:0,points_max,rewards_last:0,rewards_cur:0,rewards_max:points_max/3}]));
state=createState();consume(state,{match_profile:{daily_stages}},'alpha:1',1);assert.equal(abyssPendingRewards(state),false,'nothing earned: skip empty claim');
daily_stages[0]={...daily_stages[0],points_cur:3,rewards_cur:1};consume(state,{match_profile:{daily_stages}},'alpha:1',1);assert.equal(abyssPendingRewards(state),true,'earned reward still gets collected');
delete daily_stages[1].rewards_last;consume(state,{match_profile:{daily_stages}},'alpha:1',1);assert.equal(abyssPendingRewards(state),null,'missing counts preserve fallback rather than hiding a potential reward');
console.log('PASS: idle main response without matchmaking_state; preserve active phases; reject invalid responses; no empty claims; detect real pending rewards; unknown reward counts.');
