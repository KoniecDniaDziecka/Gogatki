"""Package the Gargonem Auto Abyss extraction without external runtime dependencies."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
version='1.1.10'
core=(root/'sources/auto-otchlan/core.js').read_text()
runtime=(root/'sources/auto-otchlan/runtime.js').read_text()
assert runtime.count('// __CORE__')==1
assert runtime.count('__AUTO_ABYSS_VERSION__')==1
runtime=runtime.replace('__AUTO_ABYSS_VERSION__',version)
url='https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/auto-otchlan.user.js'
header=f'''// ==UserScript==
// @name         Auto Otchłań — samodzielny (SI/NI)
// @namespace    gogatki.local.auto-otchlan.standalone
// @version      {version}
// @description  Auto Otchłań wyodrębnione z Gargonem: kolejka, akceptacja, zestawy pod profesje, Auto F i odbiór skrzynek.
// @author       Gogatki; oryginalny moduł: Gargonem
// @match        https://*.margonem.pl/*
// @match        https://*.margonem.com/*
// @match        http://*.margonem.pl/*
// @match        http://*.margonem.com/*
// @exclude      *://www.margonem.pl/*
// @exclude      *://www.margonem.com/*
// @exclude      *://forum.margonem.pl/*
// @exclude      *://forum.margonem.com/*
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @exclude      *://dev-commons.margonem.pl/*
// @exclude      *://dev-commons.margonem.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @downloadURL  {url}
// @updateURL    {url}
// ==/UserScript==
'''
target=root/'gogatki/standalone/auto-otchlan.user.js'
target.parent.mkdir(parents=True,exist_ok=True)
runtime=runtime.replace('// __CORE__',core)
for marker,file in [('__BUILDS__','builds.js'),('__CHARACTERS__','characters.js'),('__QUEUE__','queue.js'),('__QUEUE_UI__','queue-ui.js')]:
    assert runtime.count('// '+marker)==1
    runtime=runtime.replace('// '+marker,(root/'sources/auto-otchlan'/file).read_text())
target.write_text(header+'(() => {\n'+runtime+'\nstartAutoAbyss();\n})();\n')
module=root/'gogatki/modules/otchlan-plus.js'
module.parent.mkdir(parents=True,exist_ok=True)
module.write_text('// Otchłań+ '+version+' — moduł Gogatków na podstawie Gargonem.\n'
    + "GogatkiRuntime.register({id:'otchlan-plus',name:'Otchłań+',description:'Kolejka, akceptacja walk i zestawy w otchłani.',start() {\n"
    + runtime + "\nstartAutoAbyss({title:'Otchłań+',panel:true});\n}});\n")
catalogue=root/'gogatki/catalogue.json'
if catalogue.exists():
    import json
    data=json.loads(catalogue.read_text())
    entry={'id':'otchlan-plus','name':'Otchłań+','description':'Kolejka, akceptacja walk i zestawy w otchłani.',
           'url':'https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/otchlan-plus.js?v='+version}
    data['modules']=[item for item in data['modules'] if item['id']!='otchlan-plus']+[entry]
    catalogue.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')


from native_windows import integrate as integrate_native_windows
integrate_native_windows(Path(__file__).resolve().parents[1] / 'gogatki/modules/otchlan-plus.js')
