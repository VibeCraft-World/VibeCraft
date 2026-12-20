import {validate} from './contract.js'
import {startMode,omegaHere,omegaStatus,omegaWorld} from './source.js'
export * from './constants.js'
export async function read(file){const r=await fetch(file,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(file+' '+r.status);return r.json()}
export const schema=await read('./world.schema.json')
export const catalog=await read('./catalog.json')
export const mode=location.hash.slice(1)||startMode
const keyFor=m=>'vc051:'+location.pathname+':'+m
const key=keyFor(mode)
export function load(w){validate(w,schema);sessionStorage.setItem(key,JSON.stringify(w));location.reload()}
export function importWorld(w){validate(w,schema);sessionStorage.setItem(keyFor('work'),JSON.stringify(w));location.hash='work';location.reload()}
export function openMode(m){sessionStorage.removeItem(keyFor(m));location.hash=m;location.reload()}
export function reset(){sessionStorage.removeItem(key);location.reload()}
let saved=null,shared=null,error=''
try{saved=JSON.parse(sessionStorage.getItem(key))}catch{}
if(mode==='shared')try{shared=await read('./api/world')}catch(e){error=e.message}
if(['server','omega'].includes(mode)&&omegaHere)try{saved=null;shared=omegaWorld(await omegaStatus())}catch(e){error=e.message}
export const sourceError=error
export const world=validate(saved||shared||await read(['empty','work','server','omega'].includes(mode)?'./world.json':mode==='self'?'./self.json':'./demo.json'),schema)
export const {nodes,edges,matrix=[]}=world
export const byId=Object.fromEntries(nodes.map(n=>[n.id,n]))
export const seedSessions=(world.sessions||[]).map(s=>{
 const instance=world.instances.find(i=>i.id===s.instance)
 const agent=world.agents.find(a=>a.id===instance.agent)
 const task=world.tasks?.find(t=>t.session===s.id)
 return {...s,origin:instance.host,agentName:agent.name,target:s.target||task?.target||instance.host,title:s.title||task?.title||s.status,messages:structuredClone(s.messages||[])}
})
