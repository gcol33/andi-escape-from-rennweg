import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width,height] of [[390,664],[375,667],[844,390],[390,583]] as const) {
  test('phone label clearance at '+width+'x'+height,async({page})=>{
    await page.setViewportSize({width,height});
    await openGame(page,{theme:'manga'});
    const result=await page.evaluate(()=>{
      const {game,clock,stage}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      const errors=new Set<string>();
      const compact=innerHeight===583;
      const expectedHeights=compact?[38,46,60]:[38,48,64];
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
        if(group==='choice')for(const row of rows.values()){
          if(row.height!==expectedHeights[row.lines-1])errors.add(id+' '+row.lines+' lines in '+row.height+' px');
        }
        return buttons;
      }
      // A shared text scene isolates choice layout from module and ending screens.
      const base=game.sceneState('charly');
      const clean=(label:string)=>label.toUpperCase().split(/\s+/).join('');
      let choices=0;
      const positions=new Set<string>();
      for(const scene of Object.values(game.context.story.scenes)){
        const shown=new Set<string>();
        for(const choice of scene.choices){
          const positive=(key:keyof typeof choice.requires)=>choice.requires[key].filter(t=>!t.negated).map(t=>t.name);
          const flags=positive('flags'), keyItems=positive('items'),skills=positive('skills');
          const key=JSON.stringify([flags,keyItems,skills]);
          if(shown.has(key))continue;
          shown.add(key);
          game.load({...base,run:{...base.run,phase:'choices',presented:scene.choices,flags,keyFlags:[],
            inventory:{keyItems,skills,consumables:{}}}});
          const rendered=check('choice',scene.id,16);
          positions.add(JSON.stringify(['[data-part=reading]','[data-part=menu]','[data-slot=story]'].map(selector=>{
            const node=document.querySelector(selector);
            if(!node)throw Error(selector);
            return node.getBoundingClientRect();
          })));
          for(const [i,entry] of game.model.choices.entries()){
            if(clean(rendered[i]?.textContent??'')!==clean(entry.label))errors.add(scene.id+' clipped '+entry.label);
          }
          if(!game.model.choices.some(entry=>entry.label===choice.label||entry.label.startsWith(choice.label+' [Uses: ')))errors.add(scene.id+' missing '+choice.label);
          if(rendered.length!==game.model.choices.length)errors.add(scene.id+' missing choices');
        }
        choices+=scene.choices.length;
      }
      if(positions.size!==1)errors.add('story layout moved');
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
      return {minimum,counts,choices,errors:[...errors]};
    });
    console.log(width,height,result.minimum,result.counts,result.choices);
    expect(result.counts.choice).toBeGreaterThanOrEqual(result.choices);
    expect(result.counts.quiz).toBe(18);
    expect(result.errors).toEqual([]);
  });
}
