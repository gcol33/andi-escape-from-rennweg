import { expect,test } from '@playwright/test';
import { player } from '../../player.ts';

for (const [width,height] of [[375,667],[390,664],[390,745],[390,844],[430,932],[412,839],[667,375],[839,412],[844,390]] as const) {
  test('phone edges, touch targets and announcement at '+width+'x'+height,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto('./?fresh=1&seed=1');
    const boxes=page.locator('.password-char');
    await expect(boxes).toHaveCount(6);
    const gate=await boxes.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()));
    expect.soft(gate[0].left).toBeCloseTo(16,0);
    expect.soft(width-gate[5].right).toBeCloseTo(20,0);
    await page.locator('#password-inputs input').fill(player.gate?.password ?? '');
    await page.waitForFunction(()=>!!window.sceneweaver);
    const failures=await page.evaluate(()=>{
      const {game,clock,stage}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      const errors=new Set<string>();
      const check=(key:string,value:number,target=16)=>{
        if(Math.abs(value-target)>.6) errors.add(key+' '+value+' expected '+target);
      };
      const nodes=(sel:string)=>[...document.querySelectorAll<HTMLElement>(sel)].filter(el=>el.getBoundingClientRect().width);
      const bounds=(sel:string)=>{
        const el=nodes(sel)[0];
        if(!el) throw Error(sel);
        return el.getBoundingClientRect();
      };
      const frame=()=>bounds('.sw-stage');
      function edges(sel:string,left=0,right=innerWidth,controls=false){
        const list=nodes(sel);
        if(!list.length) errors.add('missing '+sel);
        const rects=list.map(el=>{
          const rect=el.getBoundingClientRect();
          const type=getComputedStyle(el.querySelector('.sw-glyph')??el);
          if(controls && (rect.height<44 || (el.dataset.part!=='sound' && parseFloat(type.fontSize)<16)))
            errors.add(sel+' '+el.dataset.slot+' small '+rect.height+' '+type.fontSize);
          const shadow=getComputedStyle(el).boxShadow;
          const dx=shadow==='none'||shadow.includes('inset')?0:parseFloat(shadow.split(') ')[1]??'0');
          return [rect.left,rect.right+dx];
        });
        check(sel+' left',Math.min(...rects.map(([x])=>Number(x)))-left);
        check(sel+' right',right-Math.max(...rects.map(([,x])=>Number(x))));
      }
      function audit(){
        const size=game.layout.story.type?.sizePx??20;
        for(const el of nodes('.sw-glyph,button,.sw-reading-tools span,.sw-browser *,.sw-notices *,.sw-prompt *')){
          if(getComputedStyle(el).visibility!=='visible'||!Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent?.trim())&&!el.matches('.sw-glyph'))continue;
          if(el.matches('[data-part=sound],[data-part=reset]')) continue;
          const min=el.closest('button,[role=button]')?size*.8:size*.7;
          const px=parseFloat(getComputedStyle(el).fontSize);
          if(px+.01<min)errors.add((el.closest('[data-slot]')?.getAttribute('data-slot')??el.className)+' '+px+' under '+min);
        }
      }
      function load(id:string){
        const base=game.sceneState(id);
        const inventory={...base.run.inventory,keyItems:['Charcoal','Flora Book','Lighter','Magnifying Glass'],skills:['Smile'],
          consumables:{Aspirin:1,'Break Room Snacks':1,'Energy Drink':1,'Granola Bar':1,'Spicy Goulash':1,'First Aid Kit':1}};
        game.load({...base,run:{...base.run,inventory}});
        if(id!=='start') while(game.state.run.phase==='text') game.dispatch({type:'advance'});
      }
      load('start');
      const left=bounds('[data-part=reading]').left;
      check('reset',bounds('[data-part=reset]').left);
      edges('header button:not([hidden])',left,innerWidth,true);
      edges('[data-slot=story]',left);
      edges('.sw-continue',left,innerWidth,true);
      audit();
      const y=bounds('[data-slot=story]').y;
      if((game.layout.story.type?.sizePx??0)<20) errors.add('story size');
      for(const [i,id] of ['karl_2','WOLFGANG','JEN','JEN'].entries()){
        load(id);
        if(i===3){
          const state=game.state, choices=game.context.story.scenes.charly?.choices;
          const pair=choices?.slice(0,2)??[];
          game.load({...state,run:{...state.run,presented:[...pair,...pair]}});
        }
        audit();
        check(id+' count',game.model.choices.length,i+1);
        edges('[data-slot^=choice-][data-shown=true]',left,innerWidth,true);
        check('story y',bounds('[data-slot=story]').y,y);
      }
      load('stairs_1');
      check('stair choices', game.model.choices.length, 3);
      edges('[data-slot^=choice-][data-shown=true]',left,innerWidth,true);
      load('AGNES_battle');
      const hero=bounds('[data-slot=hero]'), foe=bounds('[data-slot=foe]');
      const image=bounds('.sw-background'), panel=bounds('[data-part=combat]');
      check('hero',hero.left);check('hero bottom',(panel.left?image.bottom:panel.top)-hero.bottom);
      check('enemy',image.right-foe.right);check('enemy top',foe.top-image.top);
      const intro=getComputedStyle(stage.element,'::after');
      if(!stage.element.hasAttribute('data-intro')) errors.add('intro absent');
      check('intro centre',frame().top+parseFloat(intro.top)+parseFloat(intro.height)/2,(foe.bottom+hero.top)/2);
      clock.step(4000);
      for(const el of nodes('[data-slot$="-hp"] .sw-glyph,[data-slot$="-mp"] .sw-glyph,[data-slot$="Label"] .sw-glyph')){
        if(parseFloat(getComputedStyle(el).fontSize)<14)errors.add('gauge '+getComputedStyle(el).fontSize);
      }
      edges('[data-slot^=control-][data-shown=true]',panel.left,innerWidth,true);
      check('commands bottom',innerHeight-bounds('[data-slot=control-3]').bottom);
      for(const meter of nodes('.sw-meter'))check('meter height',meter.getBoundingClientRect().height,14);
      const command=nodes('[data-slot=control-3]')[0];
      if(command) {
        const shadow=getComputedStyle(command).boxShadow;
        if(!shadow.includes('inset') && shadow!=='none' && parseFloat(shadow.split(') ')[1]?.split(' ')[1]??'0')>0)
          errors.add('command shadow inside bottom inset');
      }
      audit();
      for(const slot of [...game.layout.log,game.layout.taunt]){
        if((slot.type?.sizePx??0)<17) errors.add('message type '+slot.type?.sizePx);
        check('message left',slot.x-panel.left);
        check('message right',innerWidth-slot.x-slot.width);
      }
      for(const action of ['skill','item']){
        load('AGNES_battle');clock.step(4000);
        nodes('[data-action='+action+']')[0]?.click();
        audit();
        const fields=nodes('[data-slot^=field-control-] .sw-glyph');
        if(!fields.length || fields.some(el=>parseFloat(getComputedStyle(el).fontSize)<17))
          errors.add(action+' row font');
        for(const icon of nodes('.sw-control-icon')){
          const box=icon.getBoundingClientRect();
          for(const glyph of fields){
            const r=glyph.getBoundingClientRect();
            if(r.right>box.left && r.left<box.right && r.bottom>box.top && r.top<box.bottom)
              errors.add('item icon covers '+glyph.parentElement?.textContent);
          }
        }
        if(bounds('[data-part=combat]').left===0 && bounds('[data-part=combat]').top<hero.bottom)
          errors.add(action+' overlaps HP');
        edges('[data-slot^=control-][data-shown=true]',panel.left,innerWidth,true);
      }
      load('STEFAN_battle');
      clock.step(4000);
      for(const field of ['hero-name','foe-name','hero-hp','foe-hp','hero-mp']){
        const glyph=nodes('[data-slot='+field+'] .sw-glyph')[0];
        if(!glyph) errors.add('missing '+field);
        else check(field,parseFloat(getComputedStyle(glyph).fontSize));
      }
      load('memory_start');
      clock.step(1000);
      audit();
      if(!stage.element.matches('[data-screen=memory]'))errors.add('missing memory');
      load('quiz_excursion2');
      clock.step(1000);
      audit();
      load('quiz_excursion');
      if(nodes('header[data-part=header]').length)errors.add('reading controls over quiz');
      edges('[data-slot^=control-][data-shown=true]',0,innerWidth,true);
      audit();
      load('FRANZ_tarot');
      for(let i=0;i<3;i++)game.dispatch({type:'module',module:'tarot',input:'next'});
      clock.step(1000);
      audit();
      if(nodes('header[data-part=header]').length)errors.add('reading controls over tarot');
      const deck=game.layout.viewport;
      if(innerHeight>innerWidth)check('first card',deck?.cards?.[0]?.x??0);
      else {
        check('spread left',deck?.spread?.[0]?.name.x??0);
        const last=deck?.spread?.[2]?.name;
        check('spread right',innerWidth-(last?.x??0)-(last?.width??0));
      }
      load('AGNES_defeat');
      edges('[data-slot=endingTitle]',0,innerWidth>innerHeight?left:innerWidth);
      load('start');
      nodes('[data-part=menu]')[0]?.click();
      edges('.sw-browser nav button',0,innerWidth,true);
      for(const tab of nodes('.sw-browser nav button')) {tab.click();audit();}
      return [...errors];
    });
    expect.soft(failures).toEqual([]);
    await page.getByRole('button',{name:'Saves',exact:true}).click();
    await page.getByRole('button',{name:'Save, load and battle style'}).click();
    const files=await page.locator('.sw-menu [data-shown=true] .sw-glyph').evaluateAll(glyphs=>glyphs.map(el=>{
      const slot=el.closest<HTMLElement>('[data-slot]');
      if(!slot) throw Error('Missing file slot');
      const scale=slot.getBoundingClientRect().width/parseFloat(slot.style.width);
      return parseFloat(getComputedStyle(el).fontSize)*scale;
    }));
    expect(files.length).toBeGreaterThan(0);
    expect(Math.min(...files)).toBeGreaterThanOrEqual(15.99);
  });
}
