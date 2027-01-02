// Legacy feature suites still operate the real controls. Reveal the containing
// wizard step / disclosure with UI clicks before an old test uses a control.
// New report_wizard.cjs tests the explicit user journey without this adapter.
const {chromium}=require('playwright');
const originalLaunch=chromium.launch.bind(chromium);
function wrapPage(page){
  if(page.__navigationAdapter)return page;page.__navigationAdapter=true;
  const originalLocator=page.locator.bind(page);
  async function reveal(locator){
    if(await page.evaluate(()=>matchMedia('print').matches))return;
    if(!await locator.count())return;
    const myPanel=await locator.first().evaluate(e=>e.closest('[data-my-panel]')?.dataset.myPanel);
    if(myPanel&& !await locator.first().isVisible())await originalLocator('.my-tabs a[href="#'+myPanel+'"]').click();
    const info=await locator.first().evaluate(e=>({step:e.closest('[data-report-panel]')?.dataset.reportPanel,preview:!!e.closest('#deck,.preview-tools'),summaries:[]}));
    const target=info.step||(info.preview?'4':null);
    if(target&&await originalLocator('[data-step="'+target+'"]').count()){
      // Reading/exporting a blank report is a legacy fixture; navigate without
      // faking input or altering production state, using the allowed first step.
      const current=await originalLocator('[data-step="'+target+'"]').getAttribute('aria-current');
      if(!current){
        if(target!=='1'&&!await originalLocator('[name=address]').inputValue())return;
        await originalLocator('[data-step="'+target+'"]').click();
      }
    }
    const layer=await locator.first().evaluate(e=>e.closest('[data-layer]')?.dataset.layer);
    if(layer!=null)await originalLocator('[data-layer-tab="'+layer+'"]').click();
    const ids=await locator.first().evaluate(e=>{const list=[];for(let p=e.tagName==='SUMMARY'?e.parentElement.parentElement:e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open){if(!p.id)p.id='test-disclosure-'+Math.random().toString(36).slice(2);list.unshift(p.id);}return list;});
    for(const id of ids)await originalLocator('#'+id+'>summary').click();
  }
  const active=new Set(['innerText','waitFor','dblclick','click','fill','check','uncheck','selectOption','setInputFiles','press','focus','screenshot','evaluate','evaluateAll']);
  function wrap(locator){return new Proxy(locator,{get(target,key){const value=target[key];if(typeof value!=='function')return value;
    if(active.has(key))return async(...args)=>{if(key!=='evaluateAll')await target.first().waitFor({state:'attached'});await reveal(target);
      // Old suites requested a manual lookup. Entering step 2 now performs it;
      // wait for that real request, and only click when retry remains available.
      if(key==='click'&&await target.first().getAttribute('id')==='lookup-button'){
        await page.waitForFunction(()=>document.querySelector('#lookup-results').getAttribute('aria-busy')!=='true');
        if(!await target.isVisible())return;
      }
      return value.apply(target,args);};
    if(['first','last','nth','locator','filter','getByRole','getByText','getByLabel'].includes(key))return(...args)=>wrap(value.apply(target,args));
    return value.bind(target);
  }});}
  page.locator=(...args)=>wrap(originalLocator(...args));return page;
}
chromium.launch=async(...args)=>{const browser=await originalLaunch(...args),context=browser.newContext.bind(browser),page=browser.newPage.bind(browser);browser.newContext=async(...a)=>{const c=await context(...a),p=c.newPage.bind(c);c.newPage=async(...b)=>wrapPage(await p(...b));return c;};browser.newPage=async(...a)=>wrapPage(await page(...a));return browser;};
