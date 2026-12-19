import { expect, test } from '@playwright/test';
import { choiceSets } from '../support/choice-sets.ts';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width,height] of [[390,664],[375,667],[844,390],[390,583]] as const) {
  test('phone label clearance at '+width+'x'+height,async({page})=>{
    await page.setViewportSize({width,height});
    await openGame(page,{theme:'manga'});
    const {scenes,initial}=await page.evaluate(()=>{
      const {game}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      return {scenes:Object.values(game.context.story.scenes),initial:game.state.run};
    });
    const sets=choiceSets(scenes,initial);
    expect(Math.max(...sets.map(s=>s.count))).toBe(3);
    const result=await page.evaluate(sets=>{
      const {game,clock,stage}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      const errors=new Set<string>();
      const compact=innerHeight===583;
      const expectedHeights=compact?[38,44]:[38,48];
      const minimum:Record<string,number>={};
      const counts:Record<string,number>={};
      function check(group:string,id:string,font:number){
        const selector=group==='choice'?'choice-':'control-';
        const buttons=stage.element.querySelectorAll<HTMLElement>('[data-shown=true][data-slot^='+selector+']');
        if(!buttons.length) throw Error(id+' no buttons');
        const rows=new Map<number,{height:number;lines:number}>();
        for(const button of buttons){
          if(button.dataset.action==='main')continue;
          const style=getComputedStyle(button);
          const box=button.getBoundingClientRect();
          const glyphs=[...button.querySelectorAll<HTMLElement>('.sw-glyph')]
            .filter(el=>el.textContent?.trim()&&getComputedStyle(el).visibility==='visible');
          const row=rows.get(box.y)??{height:box.height,lines:0};
          if(row.height!==box.height)errors.add(id+' unequal row');
          row.lines=Math.max(row.lines,new Set(glyphs.map(el=>el.closest('.sw-line'))).size);
          rows.set(box.y,row);
          if(!glyphs.length)throw Error(id+' missing text '+button.dataset.slot);
          const rects=glyphs.flatMap(el=>[el.getBoundingClientRect(),...[...el.querySelectorAll('path')].map(path=>path.getBoundingClientRect())]);
          const gaps=[
            Math.min(...rects.map(r=>r.left))-box.left-parseFloat(style.borderLeftWidth),
            box.right-Math.max(...rects.map(r=>r.right))-parseFloat(style.borderRightWidth),
            Math.min(...rects.map(r=>r.top))-box.top-parseFloat(style.borderTopWidth),
            box.bottom-Math.max(...rects.map(r=>r.bottom))-parseFloat(style.borderBottomWidth),
          ];
          minimum[group]=Math.min(minimum[group]??Infinity,...gaps);
          counts[group]=(counts[group]??0)+1;
          if(Math.min(...gaps)<(compact?4:5))errors.add(id+' '+button.textContent+' '+gaps.map(n=>n.toFixed(2)).join('/'));
          if(glyphs.some(el=>parseFloat(getComputedStyle(el).fontSize)<font))errors.add(id+' font '+button.textContent);
        }
        if (group==='skill'||group==='item') {
          const back = stage.element.querySelector('[data-action=main][data-shown=true]')?.getBoundingClientRect();
          if (!back) throw Error(id+' missing Back');
          for (const [y,row] of rows) if (y+row.height>back.top-4) errors.add(id+' tile touches Back');
        }
        if(group==='choice'){
          const boxes=[...buttons].map(button=>button.getBoundingClientRect());
          const lines=Math.max(...[...rows.values()].map(row=>row.lines));
          const gaps=new Set<number>();
          const left=document.querySelector('[data-part=reading]')?.getBoundingClientRect().left??0;
          boxes.forEach((box,i)=>{
            if(box.height!==expectedHeights[lines-1]||box.x!==left+16||box.right+3!==innerWidth-16)
              errors.add(id+' uneven column '+[box.x,box.width,box.height]);
            const prior=boxes[i-1];
            if(prior)gaps.add(box.y-prior.bottom);
            if(box.bottom+3>innerHeight-16)errors.add(id+' below margin');
          });
          if(gaps.size>1||Math.min(...gaps)<6)errors.add(id+' spacing');
        }
        return buttons;
      }
      // A shared text scene isolates choice layout from module and ending screens.
      const base=game.sceneState('charly');
      const clean=(label:string)=>label.toUpperCase().split(/\s+/).join('');
      const positions=new Map<number,string>();
      for(const {id,count,flags,keyFlags,inventory} of sets){
        const scene=game.context.story.scenes[id];
        if(!scene)throw Error(id);
        game.load({...base,run:{...base.run,phase:'choices',presented:scene.choices,flags,keyFlags,inventory}});
        const rendered=check('choice',id,16);
        const position=JSON.stringify(['[data-part=reading]','[data-part=menu]','[data-slot=story]'].map(selector=>{
          const node=document.querySelector(selector);
          if(!node)throw Error(selector);
          return node.getBoundingClientRect();
        }));
        if (positions.has(count) && positions.get(count)!==position) errors.add(id+' story layout moved');
        positions.set(count,position);
        for(const [i,entry] of game.model.choices.entries()){
          const button=rendered[i];
          if(clean(button?.textContent??'')!==clean(entry.label))errors.add(id+' clipped '+entry.label);
          const lines=[...button?.querySelectorAll('.sw-line')??[]].map(line=>line.textContent?.trim()).filter(Boolean);
          if(lines.length>1&&lines.at(-1)?.split(' ').length===1)errors.add(id+' orphan '+entry.label);
        }
        if(rendered.length!==count)errors.add(id+' missing choices');
      }
      if(positions.size!==3)errors.add('missing choice group');
      for(const id of ['quiz_excursion','quiz_excursion2']){
        game.load(game.sceneState(id));
        while(game.state.run.phase==='text')game.dispatch({type:'advance'});
        for(let i=0;i<3;i++){
          clock.step(650);
          check('quiz',id,18);
          if(i<2)game.dispatch({type:'module',module:'quiz',input:id==='quiz_excursion'?'1':String(i)});
        }
      }
      for(const [action,full] of [['skill',true],['item',true],['item',false]] as const){
        const state=game.sceneState('AGNES_battle');
        const inventory={...state.run.inventory,keyItems:['Charcoal','Flora Book','Lighter','Magnifying Glass'],skills:['Smile'],
          consumables:{Aspirin:1,'Break Room Snacks':1,'Energy Drink':1,'Granola Bar':1,'Spicy Goulash':1,'First Aid Kit':1}};
        game.load({...state,run:{...state.run,inventory:full?inventory:{...state.run.inventory,consumables:{Aspirin:1}}}});
        while(game.state.run.phase==='text')game.dispatch({type:'advance'});
        clock.step(6000);
        stage.element.querySelector<HTMLElement>('[data-action='+action+']')?.click();
        check(action,action,17);
        const more=stage.element.querySelector<HTMLElement>('[data-action=more][data-shown=true]');
        if(more){
          more.click();
          check(action,action+' more',17);
        }
      }
      return {minimum,counts,errors:[...errors]};
    },sets);
    console.log(width,height,result.minimum,result.counts);
    expect(result.counts.choice).toBe(sets.reduce((n,set)=>n+set.count,0));
    expect(result.counts.quiz).toBe(18);
    expect(result.errors).toEqual([]);
  });
}
