// Same login bridge and per-character metadata strategy as Zestaw pod przeciwnika.
// Live packets keep the extra equipment/skill fields required for automatic inference.
function createAbyssBuildSource({w,state,read,write,getProfile}) {
    let profile=null,engine=null,owner=null,nativeList=false,importedLive=false,nativeCurrent=false,bridgeVersion=-1,signature='',staged=null;
    const entries=list=>Array.isArray(list)?list.filter(b=>b&&b.id!=null&&/^\d+$/.test(String(b.id))&&Number.isSafeInteger(Number(b.id))):[];
    const ownKey=()=>profile&&'gogatki:auto-otchlan:build-list:v1:'+profile;
    const metadata=()=>Object.values(state.builds).map(b=>({id:Number(b.id),name:String(b.name??'')})).sort((a,b)=>a.id-b.id);
    function store(){if(!profile)return;const list=metadata(),next=JSON.stringify(list);if(next===signature)return;signature=next;try{write(ownKey(),{list})}catch{}}
    function apply(data){consume(state,{builds:data},profile,w.Engine?.hero?.d?.id||w.hero?.id)}
    function restore(){
        if(!profile||nativeList||importedLive)return;
        let saved=read(ownKey(),null);const own=Array.isArray(saved?.list);
        if(!own)saved=read('gogatki:proximity:build-list:v1:'+profile,null);
        if(!Array.isArray(saved?.list))return;
        apply({action:'INIT',list:entries(saved.list).map(b=>({id:Number(b.id),name:String(b.name??'')}))});
        signature=own?JSON.stringify(metadata()):'';
        // Never restore a cached active-build ID or cached inference metadata.
    }
    function sync(){
        const next=getProfile(),communication=w.Engine?.communication||w;
        if(profile===next&&engine===w.Engine&&owner===communication)return;
        const previous=profile;
        if(previous===next&&previous!==null)Object.assign(state,createState(),{profile:next,revision:state.revision+1});
        profile=next;engine=w.Engine;owner=communication;
        state.builds={};state.current=null;nativeList=false;importedLive=false;nativeCurrent=false;bridgeVersion=-1;signature='';
        if(previous!==null||staged?.engine!==engine||staged?.owner!==owner)staged=null;
        restore();
    }
    function observe(data){
        sync();if(!data||typeof data!=='object')return;
        if(!profile){staged={data:JSON.parse(JSON.stringify(data)),engine,owner};return}
        if(Array.isArray(data.list))nativeList=true;
        if(data.currentId!=null)nativeCurrent=true;
        if(Array.isArray(data.list))store();
    }
    function refresh(force=false){
        sync();if(!profile)return;
        if(force)restore();
        if(staged&&staged.engine===engine&&staged.owner===owner){const data=staged.data;staged=null;apply(data);observe(data)}
        let early;try{early=w.__gogatkiEarlyBuilds?.peek?.()}catch{}
        if(early&&early.profile===profile&&early.engine===engine&&early.communication===(w.Engine?.communication||w)&&early.version!==bridgeVersion){
            bridgeVersion=early.version;
            if(early.received&&!nativeList){
                const data={action:early.complete?'INIT':'UPDATE_DATA',list:entries(Object.values(early.builds)).map(b=>({...b,id:Number(b.id)}))};
                if(!nativeCurrent&&early.current!=null)data.currentId=early.current;
                const confirmed=state.current;apply(data);if(nativeCurrent)state.current=confirmed;
                importedLive=true;store();
            } else if(!nativeList&&!nativeCurrent&&state.current==null&&early.received&&early.current!=null)state.current=early.current;
        }
        if(state.current==null&&w.Engine&&w.Engine.allInit!==false&&!w.Engine.lock?.check?.('logoff')){
            const index=w.document.querySelector('.builds-interface .build-index')?.textContent?.trim();
            if(index&&/^\d+$/.test(index)&&state.builds[index])state.current=Number(index);
        }
    }
    return {sync,observe,refresh};
}
