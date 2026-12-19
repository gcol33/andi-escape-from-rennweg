import { expect,test } from '@playwright/test';
import { player } from '../../player.ts';

for (const [width,height] of [[375,667],[390,664],[390,745],[390,844],[430,932],[412,839],[667,375],[839,412],[844,390]] as const) {
  test('phone edges, touch targets and announcement at '+width+'x'+height,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto('./?fresh=1&seed=1');
    const boxes=page.locator('.password-char');
    await expect(boxes).toHaveCount(6);
    const gate=await boxes.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()));
    expect.soft(gate[0].left).toBeCloseTo(width-gate[5].right-4,0);
    for(const [i,cell] of gate.entries()){
      if(width>height)expect.soft(cell.width).toBeCloseTo(cell.height,0);
      else expect.soft(gate[0].left).toBeCloseTo(16,0);
      if(i)expect.soft(cell.left-gate[i-1].right).toBeCloseTo(12,0);
    }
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
          if(controls && (rect.height<32 || (el.dataset.part!=='sound' && parseFloat(type.fontSize)<16)))
            errors.add(sel+' '+el.dataset.slot+' small '+rect.height+' '+type.fontSize);
          if(controls && el.matches('button,[role=button]') && !el.matches(':disabled,[aria-disabled=true]')){
            const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
            for(const dy of [-21,21]){
              const hit=document.elementFromPoint(x,y+dy);
              if(!el.contains(hit))errors.add('hit area '+(el.dataset.slot??el.textContent)+' at '+dy+' found '+hit?.className);
            }
          }
          const shadow=getComputedStyle(el).boxShadow;
          const dx=shadow==='none'||shadow.includes('inset')?0:parseFloat(shadow.split(') ')[1]??'0');
          return [rect.left,rect.right+dx];
        });
        check(sel+' left',Math.min(...rects.map(([x])=>Number(x)))-left);
        check(sel+' right',right-Math.max(...rects.map(([,x])=>Number(x))));
      }
      function shadow(sel:string){
        for(const el of nodes(sel)) {
          const value=getComputedStyle(el).boxShadow;
          if(!value.endsWith(' 3px 3px 0px 0px'))errors.add(sel+' shadow '+value);
        }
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
      const edge=bounds('[data-part=reading]').top;
      check('toolbar',bounds('[data-part=menu]').height,32);
      check('reset side',bounds('[data-part=reset]').height,32);
      check('reset',bounds('[data-part=reset]').left);
      edges('header button:not([hidden])',left,innerWidth,true);
      edges('[data-slot=story]',left);
      const advance=bounds('.sw-continue');
      check('Continue height',advance.height,38);
      check('Continue centre',(advance.left+advance.right+3)/2,(innerWidth+left)/2);
      if (innerWidth<innerHeight) check('Continue whitespace', advance.top-bounds('[data-slot=story]').bottom,36);
      check('Continue gap',advance.top-bounds('[data-slot=story]').bottom,innerHeight-advance.bottom-3);
      const button=nodes('.sw-continue')[0];
      if(!button)throw Error('Missing Continue');
      check('Continue size',parseFloat(getComputedStyle(button).fontSize));
      if(advance.width<185||advance.width>205)errors.add('Continue width '+advance.width);
      shadow('.sw-continue');
      audit();
      const y=bounds('[data-slot=story]').y;
      if((game.layout.story.type?.sizePx??0)<20) errors.add('story size');
      for(const [i,id] of ['karl_2','WOLFGANG','JEN'].entries()){
        load(id);
        audit();
        check(id+' count',game.model.choices.length,i+1);
        edges('[data-slot^=choice-][data-shown=true]',left,innerWidth,true);
        shadow('[data-slot^=choice-][data-shown=true]');
        for(const el of nodes('[data-slot^=choice-][data-shown=true]')){
          const h=el.getBoundingClientRect().height;
          if(h!==38&&(h<44||h>48))errors.add(id+' choice height '+h);
        }
        if (i<2) check('story y',bounds('[data-slot=story]').y,y);
        else if(bounds('[data-slot=story]').y>=y)errors.add('third row missing');
      }
      load('stairs_1');
      check('stair choices', game.model.choices.length, 3);
      edges('[data-slot^=choice-][data-shown=true]',left,innerWidth,true);
      load('AGNES_battle');
      const hero=bounds('[data-slot=hero]'), foe=bounds('[data-slot=foe]');
      const image=bounds('.sw-background'), panel=bounds('[data-part=combat]');
      check('battle edge',panel.top,edge);
      check('hero',hero.left);check('hero bottom',(panel.left?image.bottom:panel.top)-hero.bottom);
      check('enemy',image.right-foe.right);check('enemy top',foe.top-image.top);
      const intro=getComputedStyle(stage.element,'::after');
      if(!stage.element.hasAttribute('data-intro')) errors.add('intro absent');
      check('intro centre',frame().top+parseFloat(intro.top)+parseFloat(intro.height)/2,(foe.bottom+hero.top)/2);
      const shade=getComputedStyle(stage.element,'::before');
      check('dim width',parseFloat(shade.width),image.width);
      check('dim height',parseFloat(shade.height),(panel.left?image.bottom:panel.top)-image.top);
      if(intro.backgroundColor!=='rgba(0, 0, 0, 0)'||shade.backgroundColor!=='rgba(0, 0, 0, 0.8)')errors.add('intro backdrop');
      clock.step(4000);
      for(const who of ['hero','foe']){
        const output=document.querySelector<HTMLOutputElement>('.sw-change[data-target='+who+']');
        if(!output)throw Error(who+' damage missing');
        output.hidden=false;
        output.value='-22';
        const r=output.getBoundingClientRect();
        if(parseFloat(getComputedStyle(output).fontSize)<22||!r.width)errors.add(who+' damage size');
        for(const box of [hero,foe])
          if(Math.max(r.left-box.right,box.left-r.right,r.top-box.bottom,box.top-r.bottom)<10)errors.add(who+' damage clearance');
        output.hidden=true;
      }
      for(const el of nodes('[data-slot$="-hp"] .sw-glyph,[data-slot$="-mp"] .sw-glyph,[data-slot$="Label"] .sw-glyph')){
        if(parseFloat(getComputedStyle(el).fontSize)<14)errors.add('gauge '+getComputedStyle(el).fontSize);
      }
      edges('[data-slot^=control-][data-shown=true]',panel.left,innerWidth,true);
      check('commands bottom',innerHeight-bounds('[data-slot=control-3]').bottom-3);
      for(const meter of nodes('.sw-meter'))check('meter height',meter.getBoundingClientRect().height,14);
      shadow('[data-slot^=control-][data-shown=true]');
      check('attack',bounds('[data-action=attack]').height,36);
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
        for(const entry of nodes('[data-slot^=control-][data-shown=true]')){
          const rows=[...entry.querySelectorAll('.sw-line')].filter(el=>el.querySelector('.sw-glyph'));
          if(rows.length<2)continue;
          const box=entry.getBoundingClientRect();
          const centres=rows.map(el=>{
            const line=el.getBoundingClientRect();
            return (line.top+line.bottom)/2;
          });
          const top=Math.min(...centres)-box.top;
          const bottom=box.bottom-Math.max(...centres);
          if(Math.abs(top-bottom)>3||Math.min(top,bottom)<10)errors.add(action+' padding '+top+' '+bottom);
        }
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
      check('tab',bounds('.sw-browser nav button').height,32);
      check('close',bounds('.sw-browser header button').height,32);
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
