const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../gogatki');
const moduleSource=fs.readFileSync(path.join(base,'modules/otchlan-plus.js'),'utf8');
const standaloneSource=fs.readFileSync(path.join(base,'standalone/auto-otchlan.user.js'),'utf8');
function registrationCheck(moduleSource,standaloneSource) {
    for(const legacy of [false,true]) {
        let definition=null,destroyed=0,nextTimer=0;
        const timers=new Set(),requests=[],writes=[];
        const native=function(){return 'native'};
        const memory={'gogatki:auto-otchlan:settings:v1':{enabled:false,autoF:true,collapsed:true,x:350,y:80},'gogatki:auto-otchlan:builds:v1:test.margonem.pl:1':{m:'2'}};
        const w={document:{body:null},location:{hostname:'test.margonem.pl'},hero:{id:1,prof:'w'},g:{init:5},parseInput:native,_g:q=>requests.push(q),
            setInterval(){const id=++nextTimer;timers.add(id);return id},clearInterval:id=>timers.delete(id),
            setTimeout(){throw Error('No requests should run during startup without a body')},clearTimeout(){},
            addEventListener(){},removeEventListener(){}};
        w.top=w.self=w;
        const previous={destroy(){destroyed++;delete w.__gogatkiAutoAbyss}};
        if(legacy)w.__gogatkiAutoAbyss=previous;
        new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',moduleSource)({register:d=>definition=d},w,(k,d)=>memory[k]??d,(k,v)=>writes.push([k,v]));
        if(definition?.id!=='otchlan-plus'||definition.name!=='Otchłań+')throw Error('Invalid panel registration');
        definition.start();
        const active=w.__gogatkiAutoAbyss;
        if(!active?.destroy||active===previous||destroyed!==Number(legacy))throw Error('Legacy instance was not adopted');
        if(w.parseInput===native)throw Error('Parser hook not installed');
        if(requests.length||writes.length)throw Error('Registration must preserve preferences without game commands');
        const timerCount=timers.size;
        new Function('unsafeWindow','GM_getValue','GM_setValue',standaloneSource)(w,(k,d)=>memory[k]??d,(k,v)=>writes.push([k,v]));
        if(w.__gogatkiAutoAbyss!==active||timers.size!==timerCount)throw Error('Standalone duplicated the panel instance');
        active.destroy();
        if(w.parseInput!==native||w.__gogatkiAutoAbyss||timers.size)throw Error('Runtime cleanup failed');
        if(memory['gogatki:auto-otchlan:builds:v1:test.margonem.pl:1'].m!=='2'||!memory['gogatki:auto-otchlan:settings:v1'].autoF)throw Error('Preferences changed');
    }
    return 'PASS: Otchłań+ private registration; existing standalone takeover; no duplicate instance in reverse load order; settings retained; parser hook installation and cleanup; no commands before readiness.';
}
console.log(registrationCheck(moduleSource,standaloneSource));
