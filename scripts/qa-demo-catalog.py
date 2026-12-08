"""Smoke-test an opted-in demo build; no test meals persist outside each context."""
import os, re
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('CHEF_PREVIEW_URL', 'http://127.0.0.1:4192')
chromium = os.environ.get('CHROMIUM_EXECUTABLE')
cases = [
    ('Chilli salmon & teriyaki noodles', 4, 'Oven'),
    ('Chilli salmon & teriyaki noodles', 4, 'Air fryer'),
    ('Overnight oats, three ways', 2, 'Banana and Walnut'),
    ('Shepherd’s pie', 5, None),
    ('Beef & broccoli stir-fry', 6, None),
    ('Smoky white bean shakshuka', 4, None),
    ('Winter lentil & potato stew', 8, None),
    ('Sausage & ricotta pasta bake', 8, None),
    ('Crispy sesame tofu', 6, None),
    ('Cold peanut & lime noodle salad', 4, None),
    ('Baked vanilla cheesecake', 9, None),
]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=chromium, args=['--no-sandbox'])
    for name, servings, route in cases:
        c = b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
        page = c.new_page()
        page.set_default_timeout(12000)
        page.goto(base + '/recipes')
        expect(page.locator('.recipe-card')).to_have_count(10)
        expect(page.get_by_role('button',name='View Spaghetti Bolognese')).to_have_count(0)
        expect(page.get_by_role('button',name='View Aubergine & lentil lasagne')).to_have_count(0)
        page.get_by_role('button', name=name, exact=True).click()
        expect(page.get_by_role('heading', name=name, exact=True)).to_be_visible()
        expect(page.get_by_role('link', name='Original recipe')).to_have_attribute('href', re.compile('^https://'))
        if name.startswith('Overnight'):
            page.get_by_role('combobox', name=re.compile('Recipe variation', re.I)).select_option(label=route)
        page.get_by_role('button', name='Add to planner', exact=True).click()
        dialog = page.get_by_role('dialog')
        dialog.locator('select:has(option[value=dinner])').select_option('dinner')
        dialog.get_by_role('spinbutton', name='Servings').fill(str(servings))
        dialog.get_by_role('button', name='Add to planner', exact=True).click()
        expect(page.get_by_text(' planned for ', exact=False)).to_be_visible()
        page.goto(base + '/shopping')
        expect(page.locator('.shopping-item-copy').first).to_be_visible()
        items = page.locator('.shopping-category li').all_inner_texts()
        assert len(items) >= 5
        if name.startswith('Overnight'):
            assert any('walnuts' in i and '2 tbsp' in i for i in items), items
            assert not any('peanut' in i or 'raspberr' in i for i in items), items
        if name.startswith('Chilli salmon'):
            assert any('noodles' in i and '600 g' in i for i in items), items
        page.goto(base + '/planner')
        page.get_by_role('button', name=f'Actions for {name}', exact=True).click()
        page.get_by_role('link', name='Cook this meal').click()
        if name.startswith('Chilli salmon'):
            page.get_by_role('button', name=route, exact=True).click()
        region = page.get_by_role('region', name='Current cooking step')
        expect(region).to_be_visible()
        expect(page.locator('.cook-guide .eyebrow')).to_contain_text(f'{servings} servings', ignore_case=True)
        trace, timers = [], []
        for _ in range(24):
            expect(region.get_by_role('heading',level=2)).to_be_visible()
            trace.append(region.get_by_role('heading',level=2).inner_text())
            timers.extend(region.locator('.cook-presets button').all_inner_texts())
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            finish = page.get_by_role('button', name='Finish steps', exact=True)
            if finish.is_visible():
                finish.click()
                break
            page.get_by_role('button', name='Next step', exact=True).click()
        expect(page.get_by_role('heading',name='Ready to serve?')).to_be_visible()
        if name.startswith('Chilli salmon'):
            assert any(('8:00' if route == 'Air fryer' else '12:00') in timer for timer in timers), timers
            assert not any(('12:00' if route == 'Air fryer' else '8:00') in timer for timer in timers), timers
        if name.startswith('Overnight'):
            assert 'walnuts' in ' '.join(trace) and 'raspberry jam' not in ' '.join(trace)
        print(f'{name} | {route or "default"} | {len(trace)} steps | {len(items)} Shopping rows', flush=True)
        c.close()
    if prod := os.environ.get('CHEF_DEFAULT_URL'):
        page = b.new_page()
        page.goto(prod + '/recipes')
        expect(page.get_by_role('button', name='View Spaghetti Bolognese')).to_be_visible()
        expect(page.get_by_role('button', name='View Overnight oats, three ways')).to_have_count(0)
        print('Default build still has its original catalogue', flush=True)
    b.close()
