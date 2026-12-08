#!/usr/bin/env python3
# Optional UI smoke suite. Run against a locally served production build.
import os

from playwright.sync_api import sync_playwright, expect

base = os.getenv('CHEF_PREVIEW_URL', 'http://127.0.0.1:4192').rstrip('/')
executable = os.getenv('CHROMIUM_EXECUTABLE')
recipes = [
    dict(name='Kitchen tray QA', ingredients=['400g potatoes','4 tbsp olive oil'], steps=[
        'Slice the potatoes.', 'Toss the slices with half the oil. Roast for 20 minutes.', 'Drizzle with the remaining oil.'],
        check='potato slices', portion='3 tbsp olive oil'),
    dict(name='Wok supper QA', ingredients=['200g rice noodles','2 tbsp olive oil','2 tbsp sesame oil','2 carrots'], steps=[
        'Prepare the rice noodles. Slice the carrots.', 'Fry the slices in half the oil for 4 minutes.', 'Toss the carrots and rice noodles together.'],
        check='carrot slices', alert=True),
    dict(name='Bake day QA', ingredients=['240g plain flour','120g butter','80g sugar'], steps=[
        'Preheat the oven to 180°C. Mix the plain flour and sugar.', 'Rub in the butter and bake for 25 minutes.', 'Cool before slicing.'],
        check='180 g butter'),
    dict(name='Soup pan QA', ingredients=['600ml stock','400g tin green lentils','2 onions'], steps=[
        'Soften the onions.', 'Add stock and green lentils. Simmer for 15 minutes, until thick.'],
        check='1 ½ × 400 g tins green lentils'),
    dict(name='Cold salad QA', ingredients=['2 apples','4 tbsp olive oil','1 tsp mustard'], steps=[
        'Slice the apples.', 'Toss the slices with the olive oil and mustard.', 'Chill for 20 minutes before serving.'],
        check='apple slices'),
    dict(name='Custard dessert QA', ingredients=['400ml milk','2 eggs','1 tbsp sugar'], steps=[
        'Whisk the eggs and sugar. Heat the milk separately.', 'Whisk half the milk into the eggs, then return the mixture to the pan.', 'Stir in the remaining milk. Cook gently until the custard coats a spoon.'],
        check='300 ml milk'),
]
def overlap(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
def paste_recipe(page, r):
    source = (r['name']+'\nServes 4\n\nIngredients\n'+'\n'.join(r['ingredients'])+'\n\nMethod\n'+'\n'.join(f'{i}. {line}' for i,line in enumerate(r['steps'],1)))
    page.goto(base+'/recipes/add')
    page.get_by_role('button', name='Paste Recipe', exact=True).click()
    page.evaluate('text => navigator.clipboard.writeText(text)', source)
    page.get_by_role('textbox', name='Pasted recipe text').press('Control+V')
    page.get_by_role('button', name='Fill form').click()
    expect(page.get_by_role('textbox', name='Recipe name')).to_have_value(r['name'])
    page.get_by_role('button', name='Save Recipe', exact=True).click()
    expect(page.get_by_role('heading', name=r['name'], exact=True)).to_be_visible()
def next_step(page):
    page.get_by_role('button', name='Next step', exact=True).click()
with sync_playwright() as p:
    for width,height in [(390,844),(1280,900)]:
        browser = p.chromium.launch(executable_path=executable, args=['--no-sandbox'])
        context = browser.new_context(viewport={'width':width,'height':height}, is_mobile=(width==390), has_touch=(width==390), permissions=['clipboard-read','clipboard-write'])
        page = context.new_page()
        page.set_default_timeout(5000)
        page.goto(base+'/recipes/preview-lentil-lasagne')
        expect(page.get_by_role('heading',name='Aubergine & lentil lasagne')).to_be_visible()
        page.get_by_role('button', name='Add to planner', exact=True).click()
        page.get_by_role('spinbutton', name='Servings').fill('9')
        page.get_by_role('dialog').get_by_role('button', name='Add to planner').click()
        expect(page.get_by_text('Aubergine & lentil lasagne planned for', exact=False)).to_be_visible()
        page.goto(base+'/shopping')
        expect(page.get_by_text('4.5 tbsp', exact=False).first).to_be_visible()
        page.goto(base+'/planner')
        page.get_by_role('button', name='Actions for Aubergine & lentil lasagne').click()
        page.get_by_role('link', name='Cook this meal').click()
        expect(page.get_by_text('Chef Mode · 9 servings')).to_be_visible()
        expect(page.get_by_text('Get out baking trays', exact=False)).to_be_visible()
        next_step(page)
        expect(page.locator('.cook-step-measures li')).to_have_text(['3 aubergines','3 tbsp olive oil'])
        next_step(page)
        expect(page.get_by_role('heading',level=2)).to_contain_text('oiled aubergine slices')
        page.get_by_text('Original wording').click()
        expect(page.locator('.cook-original p')).to_contain_text('Spread the slices')
        page.get_by_role('button',name='Check in · 20:00').click()
        next_step(page)
        expect(page.locator('.cook-step-measures li')).to_have_text(['1 ½ onions','1 ½ tbsp olive oil'])
        page.reload()
        expect(page.get_by_text('1 timer from other steps',exact=False)).to_be_visible()
        page.get_by_role('button',name='Previous step').click()
        expect(page.get_by_role('heading',level=2)).to_contain_text('aubergine slices')
        next_step(page)
        next_step(page)
        expect(page.locator('.cook-step-measures li')).to_have_text(['3 garlic cloves, crushed','1 ½ tsp dried oregano'])
        next_step(page)
        next_step(page)
        expect(page.get_by_text('Measure 900 ml unsweetened oat milk',exact=False)).to_be_visible()
        next_step(page)
        expect(page.locator('.cook-step-measures li')).to_have_text(['900 ml unsweetened oat milk'])
        for _ in range(5): next_step(page)
        expect(page.get_by_role('heading',level=2)).to_contain_text('Rest the lasagne for 10 minutes')
        page.get_by_role('button',name='Finish steps').click()
        expect(page.get_by_role('heading',level=2)).to_have_text('Ready to serve?')
        overlap(page)
        print(width, 'lasagne Planner → Shopping → 13 cards → serving', flush=True)
        for r in recipes:
            paste_recipe(page, r)
            page.get_by_role('button',name='More servings').click(click_count=2, delay=100)
            page.get_by_role('link',name='Start cooking').click()
            expect(page.get_by_text('Chef Mode · 6 servings')).to_be_visible()
            if r.get('alert'): expect(page.get_by_text('A few steps need a check.',exact=False)).to_be_visible()
            checked=False
            for i in range(len(r['steps'])):
                step=page.get_by_role('region',name='Current cooking step')
                body=step.inner_text()
                if r['check'] in body: checked=True
                if 'the slices' in r['steps'][i] and 'slices' in r['check']:
                    expect(page.get_by_role('heading',level=2)).to_contain_text(r['check'])
                if r.get('portion') and i>0: expect(step.get_by_text(r['portion'],exact=True)).to_be_visible()
                overlap(page)
                if i < len(r['steps'])-1: next_step(page)
            assert checked, (r['name'],r['check'])
            page.get_by_role('button',name='Finish steps').click()
            expect(page.get_by_role('heading',level=2)).to_have_text('Ready to serve?')
            print(width, r['name'], 'clipboard → save → scale → cook', flush=True)
        browser.close()
