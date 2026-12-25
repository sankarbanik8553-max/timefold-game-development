import {createRequire} from 'node:module';import fs from 'node:fs';const {chromium}=createRequire(process.cwd()+'/')('playwright');
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('console',m=>console.log(m.text().slice(0,300)));p.on('pageerror',e=>console.log('E',e.message));p.setDefaultTimeout(0);
await p.goto('http://localhost:4600/studio.html');await p.waitForFunction('window.ready');
const save=(n,u)=>{for(const [i,s] of ['c','n'].entries())fs.writeFileSync(`cards/${n}_${s}.png`,Buffer.from(u[i].split(',')[1],'base64'))};
for(const j of JSON.parse(process.argv[2])){const [name,fn,...a]=j;const u=await p.evaluate(([fn,a])=>window[fn](...a),[fn,a]);if(name==='?')console.log(JSON.stringify(u));else{save(name,u);console.log(name,u.slice(2).join(' '))}}
await b.close();
