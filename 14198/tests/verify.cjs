// Optional end-to-end audit. Run from the 14198 directory with Node.js and Playwright.
'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const crypto = require('node:crypto');
const {spawn,execFileSync} = require('node:child_process');
const {once} = require('node:events');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const python = process.env.PYTHON || 'python';
const root = path.resolve(__dirname,'..');
process.chdir(root);
const serverCode = [
  'from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler',
  'server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)',
  'print(server.server_port,flush=True)',
  'server.serve_forever()'
].join('\n');
async function verify(){
  const version=execFileSync(python,['--version'],{encoding:'utf8'}).trim();
  console.log(os.platform(),os.release(),os.arch(),'|',version,'| Node',process.version,'| Playwright',require('playwright/package.json').version);
  const archived=JSON.parse(fs.readFileSync('rubric/results.json','utf8'));
  const data=fs.readFileSync('inputs/schedule.json','utf8');
  const icons=fs.readFileSync('inputs/art/icons.json','utf8');
  assert.equal(fs.readFileSync('reference/data.js','utf8'),'const schedule = '+data+';\nconst paths = '+icons+';\n');
  const manifest=fs.readFileSync('SHA256SUMS.txt','utf8').trim().split(/\r?\n/);
  for(const line of manifest){
    const [hash,file]=line.split('  ');
    const actual=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    assert.equal(actual,hash,file);
  }
  console.log('SHA256 verified:',manifest.length,'files; schedule and icons match');
  const server=spawn(python,['-B','-c',serverCode],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  let browser;
  try{
    const port=await Promise.race([once(server.stdout,'data').then(([buf])=>Number(buf.toString().trim())),
      once(server,'exit').then(()=>{throw Error('Static server stopped')})]);
    assert(Number.isInteger(port)&&port>0);
    const base='http://127.0.0.1:'+port;
    browser=await chromium.launch({channel:'chrome',headless:true});
    console.log('Chrome',browser.version(),'| DPR 1 | 1440x900, 390x844');
    const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
    const errors=[];
    context.on('page',page=>{
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
      page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))errors.push(r.url())});
    });
    const audit=await context.newPage();
    await audit.goto(base+'/tests/');
    const normal=await audit.evaluate(()=>run(false));
    assert.equal(normal.length,184);
    assert.deepEqual(normal.filter(r=>!r.pass),[]);
    assert.deepEqual(normal.filter(r=>r.round===1),normal.filter(r=>r.round===2).map(r=>({...r,round:1})));
    assert.deepEqual(normal,archived.tests);
    const edges=normal.filter(r=>r.name.includes('七列左右边界')||r.name.includes('其余行与星期对齐'));
    assert.equal(edges.length,24);
    console.log('Replay:',normal.length,'passed, 0 failed; rounds identical; max edge delta',Math.max(...edges.map(r=>r.delta)),'px');
    const negative=await audit.evaluate(()=>run(true));
    const bad=negative.filter(r=>!r.pass);
    assert.equal(bad.length,4);
    assert(bad.every(r=>r.delta===3&&r.name==='R2 S01 七列左右边界'));
    assert.deepEqual(bad,archived.control);
    console.log('Negative control:',bad.length,'of 4 injected 3px errors detected');
    const view=await context.newPage();
    view.on('request',r=>{if(/\/(frames|boards)\//.test(r.url()))errors.push(r.url())});
    const overlay=await context.newPage();
    await overlay.goto(base+'/tests/compare.html');
    let cases=0,checks=0;
    for(const width of [1440,390,320,375,414,640,900,901,1024,1120,1280]){
      const height=width<=900?844:900;
      await view.setViewportSize({width,height});
      for(const state of ['S01','S02','S03']){
        const id=state+'-'+width;
        await view.goto(base+'/reference/?state='+state);
        await view.evaluate(()=>document.fonts.ready);
        const dims=await view.evaluate(()=>({
          width:document.documentElement.scrollWidth,
          month:document.querySelector('#month').textContent,
          clips:[...document.querySelectorAll('button,b,small,h2,li,.week span')].filter(el=>el.scrollWidth>el.clientWidth+1&&el.clientWidth>0).map(el=>el.textContent)
        }));
        assert.deepEqual({id,...dims},archived.screenChecks.find(r=>r.id===id));
        assert.equal(dims.width,width);assert.deepEqual(dims.clips,[]);checks++;
        if(width!==1440&&width!==390)continue;
        const png=await view.screenshot();
        await audit.locator('#upload').setInputFiles({name:id+'.png',mimeType:'image/png',buffer:png});
        const metric=await audit.evaluate(id=>compare(id,document.querySelector('#upload').files[0]),id);
        console.log(id,metric.count+'/'+metric.total,(metric.ratio*100).toFixed(4)+'%',metric.pass?'PASS':'FAIL');
        assert(metric.pass,id+' exceeds 1.5%');
        await overlay.selectOption('#width',String(width));
        await overlay.selectOption('#scene',state);
        await overlay.waitForFunction(({id,width,state})=>{
          const f=document.querySelector('iframe'),img=document.querySelector('img');
          return img.complete&&img.naturalWidth===width&&img.src.endsWith(id+'.png')&&
            f.contentDocument?.querySelector('#month')?.textContent==='2027年'+(Number(state.slice(1))+2)+'月'&&f.contentWindow.innerWidth===width;
        },{id,width,state});
        await overlay.click('#off');
        const inside=overlay.frameLocator('iframe');
        assert(await overlay.locator('img').isHidden());
        await inside.locator('#confirm').click();
        assert(await inside.locator('dialog').isVisible());
        await inside.locator('dialog button').click();
        await inside.locator('#plus').click();
        await overlay.click('#reset');
        await overlay.waitForFunction(q=>document.querySelector('iframe').contentDocument?.querySelector('#quantity')?.textContent===q,state==='S01'?'2':'1');
        cases++;
      }
    }
    await view.goto(base+'/reference/');
    await view.keyboard.press('Tab');await view.keyboard.press('Enter');
    assert(await view.locator('dialog').isVisible());
    await view.keyboard.press('Escape');assert(!(await view.locator('dialog').isVisible()));
    await view.locator('[data-day="13"]').focus();await view.keyboard.press('Space');
    assert.equal(await view.locator('#date').textContent(),'3月13日  周六');
    assert.deepEqual(errors,[]);
    console.log('Layouts:',checks,'| overlays:',cases,'| keyboard: PASS | browser errors:',errors.length);
    console.log('PASS');
  }finally{if(browser)await browser.close();server.kill()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});

