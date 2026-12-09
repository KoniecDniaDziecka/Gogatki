const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const core=fs.readFileSync(path.join(__dirname,'../sources/auto-otchlan/core.js'),'utf8');
const {createState,consume,abyssProfileRewardsCollected}=new Function(core+';return {createState,consume,abyssProfileRewardsCollected}')();
const stages={0:{id:0,points_cur:6,points_max:6,points_step:3,rewards_last:2,rewards_cur:2,rewards_max:2},1:{id:1,points_cur:9,points_max:9,points_step:3,rewards_last:3,rewards_cur:3,rewards_max:3},2:{id:2,points_cur:12,points_max:12,points_step:3,rewards_last:4,rewards_cur:4,rewards_max:4},3:{id:3,points_cur:15,points_max:15,points_step:3,rewards_last:5,rewards_cur:5,rewards_max:5}};
const state=createState(),feed=packet=>consume(state,packet,'alpha.margonem.pl:1',1);
feed({match_main:{status:1,matches_cur:108,matches_min:0,season:20,warnings_max:9,warnings_cur:0}});
assert.equal(state.summary,null,'main response alone has no daily progress');assert.equal(state.phase,null,'season status is not matchmaking state');
feed({match_profile:{daily_stages:stages}});assert.equal(state.summary.id,3);assert(abyssProfileRewardsCollected(state.dailyStages),'actual server payload proves all four claimed stages');
for(const field of ['rewards_last','rewards_cur','rewards_max']){const changed=structuredClone(stages);changed[0][field]=null;feed({match_profile:{daily_stages:changed}});assert(!abyssProfileRewardsCollected(state.dailyStages),'missing reward fields cannot prove collection');}
const unclaimed=structuredClone(stages);unclaimed[2].rewards_last=3;feed({match_profile:{daily_stages:unclaimed}});assert(!abyssProfileRewardsCollected(state.dailyStages),'a reward in an earlier stage is still unclaimed');
const incomplete=structuredClone(stages);incomplete[1].points_cur=3;incomplete[1].rewards_cur=1;incomplete[1].rewards_last=1;feed({match_profile:{daily_stages:incomplete}});assert.equal(state.summary.id,1,'first unfinished stage shown');assert(!abyssProfileRewardsCollected(state.dailyStages));
feed({match_profile:{daily_stages:stages}});feed({match_summary:{daily_stage:{id:0,points_cur:3,points_max:6}}});assert.equal(state.dailyStages,null,'new battle progress invalidates old profile completion');
consume(state,{match_profile:{}},'beta.margonem.pl:2',2);assert.equal(state.summary,null,'no progress carried to another character');assert.equal(state.dailyStages,null);
console.log('PASS: actual match_profile.daily_stages response; four-stage claimed rewards; earlier pending rewards; missing fields; current stage; battle invalidation; profile isolation.');
