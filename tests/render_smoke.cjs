// Exercises actual frontend page-template functions with a live HTTP backend.
// This is not browser interaction or layout testing.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const base=process.argv[2]||'http://127.0.0.1:8765';
const src=fs.readFileSync('static/app.js','utf8').replace(/\ninit\(\);\s*$/,'');
const ctx=vm.createContext({console,fetch:(p,o)=>fetch(base+p,o),window:{location:{hash:''},history:{replaceState(){}}},document:{querySelector(){return null}},URL,Map,Set,Number,Math});
(async()=>{
  await vm.runInContext(src+`\n(async()=>{state.meta=await get('/api/meta');state.site=state.meta.sites[0].site_id;state.year=state.meta.years.at(-1);for(const [name,fn] of Object.entries(pages)){state.page=name;let html=await fn();if(!html.includes('<h1>')||html.includes('undefined'))throw new Error('Invalid template: '+name);console.log('PASS live template: '+name+' ('+html.length+' chars)')}state.site=state.meta.sites[5].site_id;state.year=state.meta.years[0];let html=await pages.explorer();if(!html.includes(state.meta.sites[5].location))throw new Error('Location selection failed');console.log('PASS alternate location/year render');})()`,ctx);
})().catch(e=>{console.error(e);process.exitCode=1});
