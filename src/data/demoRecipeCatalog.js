import { contentHash } from '../domain/recipe/source.js'
import { parseIngredients } from '../utils/ingredientParser.js'

// Preview adaptations of cases in the real-recipe audit. Ingredient facts
// are kept in the cards; the instructions and summaries are written here.
function demo({ slug, groups, steps, ...recipe }) {
  const sections = []
  const rows = []
  for (const [name, lines] of groups) {
    if (name) sections.push({ name, startIndex: rows.length })
    rows.push(...lines)
  }
  const ingredients = rows.join('\n')
  return {
    ...recipe,
    id: 'chef-demo-' + slug,
    ingredients,
    parsedIngredients: parseIngredients(ingredients),
    method: steps.join('\n\n'),
    ...(sections.length ? { chefIngredientGroups: { sections, revision: contentHash(ingredients) } } : {}),
  }
}

export const buildDemoRecipes = () => [
  demo({
    slug: 'salmon', name: 'Chilli salmon & teriyaki noodles', mealType: 'Dinner', servings: 2,
    time: '30 mins', icon: '🍣', badges: ['Oven or air fryer'],
    sourceUrl: 'https://www.bbcgoodfood.com/recipes/chilli-salmon-teriyaki-noodles',
    description: 'Ginger and chilli salmon over saucy noodles with a handful of crisp mangetout.',
    groups: [[null, [
      '2 skin-on salmon fillets', '1 small red chilli, deseeded and chopped', '1 tbsp mirin',
      '1 tbsp soy sauce', '½ thumb-sized piece of ginger, grated', '½ small pack coriander, chopped',
      '140g mangetout', '2 tbsp teriyaki sauce', '300g straight-to-wok noodles',
    ]]],
    steps: [
      'Whisk the mirin and soy sauce in a bowl. Mix in the red chilli, ginger and coriander, then brush the mixture over the tops of the salmon fillets.',
      'Heat the oven to 190C (170C fan) or preheat the air fryer to 180C for 4 mins. Line a rimmed baking tray for the oven method. Place the glazed salmon skin-side down in the oven or the air fryer for both methods. Leave space between the fillets so the heat can circulate. For the oven method, roast for 12–15 mins and check the thickest part is opaque and flakes easily. For the air fryer method, cook for 8–10 mins and check the thickest part is opaque and flakes easily.',
      'Add the mangetout and a small splash of water to a hot wok. Stir-fry for 2 mins.',
      'Toss the noodles and teriyaki sauce through the mangetout until piping hot. Serve the salmon on top of the noodles.',
    ],
  }),
  demo({
    slug: 'oats', name: 'Overnight oats, three ways', mealType: 'Breakfast', servings: 1,
    time: '5 mins + chilling', icon: '🥣', badges: ['Choose a flavour'],
    sourceUrl: 'https://www.budgetbytes.com/overnight-oats-base-recipe-plus-variations/',
    description: 'One jar of creamy oats. Choose blueberry and peanut butter, chocolate raspberry, or banana and walnut.',
    groups: [
      ['Base Recipe', ['50g rolled oats', '120ml milk', '½ tbsp brown sugar', '⅛ tsp cinnamon', '½ tbsp chia seeds', '1 pinch salt']],
      ['Blueberry and Peanut Butter Variation', ['1 tsp blueberry jam', '1 tbsp peanuts', '1 tbsp crunchy peanut butter', 'a few blueberries, optional']],
      ['Chocolate Raspberry Variation', ['1 tsp raspberry jam', '1 tbsp dark chocolate chips', 'a few raspberries, optional']],
      ['Banana and Walnut Variation', ['⅓ banana, diced', '1 tbsp walnuts']],
    ],
    steps: [
      'Base Recipe Instructions',
      'Tip the oats, brown sugar, cinnamon, chia seeds and salt into a lidded container. Stir the dry ingredients together so the chia seeds are evenly spread.',
      'Pour in the milk and stir well, scraping the bottom of the jar. Cover and refrigerate overnight.',
      'Blueberry and Peanut Butter Variation Instructions',
      'Swirl the blueberry jam and peanut butter through the chilled oats. Scatter the peanuts and optional blueberries over the top.',
      'Chocolate Raspberry Variation Instructions',
      'Ripple the raspberry jam through the chilled oats, then finish with the dark chocolate chips and optional raspberries.',
      'Banana and Walnut Variation Instructions',
      'Fold the banana through the chilled oats just before eating, then sprinkle the walnuts over the top.',
    ],
  }),
  demo({
    slug: 'shepherds-pie', name: 'Shepherd’s pie', mealType: 'Dinner', servings: 5,
    time: '1 hr 30 mins + cooling', icon: '🥧', badges: ['Layered bake'],
    sourceUrl: 'https://www.recipetineats.com/shepherds-pie/',
    description: 'A rich lamb filling under buttery mash with a fork-raked, golden top.',
    groups: [
      ['Filling', ['1½ tbsp olive oil', '2 garlic cloves, minced', '1 onion, diced', '1 carrot, diced', '1 celery stick, diced',
        '¾ tsp dried thyme', '¾ tsp dried rosemary', '750g lamb mince', '35g plain flour', '60g tomato purée',
        '500ml beef stock', '125ml red wine', '1 beef stock cube', '1 tbsp Worcestershire sauce',
        '2 bay leaves', '¾ tsp salt', '½ tsp black pepper', '150g frozen peas']],
      ['Mashed Potato', ['1.2kg potatoes, peeled and cubed', '165ml milk', '30g unsalted butter']],
      ['Cheesy crust', ['25g parmesan, grated', '30g unsalted butter, melted']],
    ],
    steps: [
      'To make the filling',
      'Warm the olive oil in a deep frying pan. Soften the onion, garlic, carrot and celery for 4 minutes.',
      'Turn up the heat and fry the lamb mince, breaking up large clumps with a wooden spoon until browned.',
      'Stir the flour and tomato purée through the lamb. Add the beef stock, red wine, crumble in the stock cube and stir in the Worcestershire sauce, thyme, rosemary and bay leaves.',
      'Simmer uncovered for about 30 minutes, until the filling is thick and the lamb is thoroughly cooked. Stir in the peas, salt and pepper, remove the bay leaves and transfer to a baking dish. Let the filling cool until firm enough to hold the mash.',
      'To make the mashed potato',
      'Boil the potatoes for about 15 minutes, until a fork slips through easily. Drain, let them steam for a moment, then mash with the 30g butter for the mash and the milk.',
      'To assemble',
      'Set the oven to 180°C. Spoon the mash over the filling and rake the surface with a fork. Scatter the parmesan on top and drizzle over the melted butter.',
      'Bake for 30–40 minutes, until the top is golden and the filling is bubbling and piping hot throughout. Let the pie stand for 5 minutes before serving.',
    ],
  }),
  demo({
    slug: 'beef-broccoli', name: 'Beef & broccoli stir-fry', mealType: 'Dinner', servings: 6,
    time: '50 mins', icon: '🥦', badges: ['Wok supper'],
    sourceUrl: 'https://thewoksoflife.com/beef-with-broccoli-all-purpose-stir-fry-sauce/',
    description: 'Tender beef, bright broccoli and a glossy sauce made in the wok.',
    groups: [
      ['Marinade', ['450g flank steak, thinly sliced', '¼ tsp bicarbonate of soda, optional', '45ml water', '1½ tsp cornflour', '2 tsp vegetable oil', '1 tsp oyster sauce']],
      ['Sauce', ['160ml low-salt chicken stock', '1½ tsp sugar', '1½ tbsp light soy sauce', '1 tsp dark soy sauce', '1 tbsp oyster sauce', '½ tsp sesame oil', '⅛ tsp white pepper']],
      ['Stir-fry', ['350g broccoli florets', '3 tbsp vegetable oil, divided', '2 garlic cloves, minced',
        '¼ tsp ginger, grated', '1 tbsp Shaoxing wine', '2½ tbsp cornflour', '45ml water']],
    ],
    steps: [
      'To make the marinade',
      'Mix the steak with the bicarbonate of soda and 45ml water. Work in the 1½ tsp cornflour, 2 tsp vegetable oil and 1 tsp oyster sauce, then refrigerate for 30 minutes.',
      'To make the sauce',
      'Stir the sugar, both soy sauces, 1 tbsp oyster sauce, sesame oil and white pepper into the chicken stock. In a separate cup, stir 2½ tbsp cornflour into the remaining 45ml water for the slurry.',
      'Stir-fry',
      'Blanch the broccoli in boiling water for 30–60 seconds. Drain well so it will not water down the sauce.',
      'Heat 2 tbsp vegetable oil in the wok and sear the steak in batches, turning to brown both sides. Transfer it to a clean plate.',
      'Lower the heat and add the remaining 1 tbsp vegetable oil. Stir-fry the garlic and ginger briefly, then add the Shaoxing wine and the prepared sauce.',
      'Bring the sauce to a simmer. Stir the slurry again, then pour it in slowly while stirring, stopping when the sauce coats a spoon.',
      'Toss the broccoli and beef through the sauce. Heat until the beef is cooked through and the broccoli is hot but still has some bite.',
    ],
  }),
  demo({
    slug: 'shakshuka', name: 'Smoky white bean shakshuka', mealType: 'Breakfast', servings: 4,
    time: '30 mins', icon: '🍳', badges: ['One-pan brunch'],
    sourceUrl: 'https://www.budgetbytes.com/smoky-white-bean-shakshuka/',
    description: 'Eggs poached in a smoky tomato and bean sauce, finished with feta and parsley.',
    groups: [[null, [
      '2 tbsp olive oil', '4 garlic cloves, minced', '1 onion, diced', '2 × 400g tins peeled plum tomatoes',
      '1½ tsp smoked paprika', '1 tsp ground cumin', '½ tsp dried oregano', '⅛ tsp chilli flakes',
      '¼ tsp salt', 'black pepper, to taste', '1 × 400g tin cannellini beans, drained', '4 eggs',
      '1 handful parsley, chopped', '55g feta, crumbled',
    ]]],
    steps: [
      'Heat the olive oil in a wide frying pan with a lid. Cook the onion and garlic for about 5 minutes, until softened.',
      'Break up the tomatoes with a spoon. Add them and their juice to the pan with the paprika, cumin, oregano, chilli flakes, salt and black pepper. Simmer for 5–7 minutes.',
      'Stir in the drained cannellini beans and let the sauce bubble for another 2–3 minutes.',
      'Make a hollow in the sauce for each egg. Crack an egg into each hollow, cover with the lid and cook gently. Check after 5 minutes and keep cooking until the whites and yolks are set.',
      'Take the pan off the heat and scatter feta and parsley over the eggs and sauce.',
    ],
  }),
  demo({
    slug: 'lentil-stew', name: 'Winter lentil & potato stew', mealType: 'Dinner', servings: 8,
    time: '55 mins', icon: '🍲', badges: ['Batch cooking'],
    sourceUrl: 'https://www.budgetbytes.com/vegan-winter-lentil-stew/',
    description: 'A thick, hearty pot of lentils, potatoes and vegetables with a little Dijon.',
    groups: [[null, [
      '2 tbsp olive oil', '1 onion, diced', '4 garlic cloves, minced', '4 carrots, diced',
      '4 celery sticks, diced', '900g potatoes, cubed', '190g dried brown lentils, rinsed',
      '1 tsp dried rosemary', '½ tsp dried thyme', '2 tbsp Dijon mustard',
      '1½ tbsp soy sauce', '1 tbsp brown sugar', '1.4l vegetable stock', '150g frozen peas',
    ]]],
    steps: [
      'Heat the olive oil in a large stockpot and cook the onion and garlic until starting to soften. Add the carrot and celery and cook until glossy.',
      'Add the potatoes, lentils, rosemary, thyme, mustard, soy sauce, brown sugar and vegetable stock. Stir to dissolve the mustard and sugar.',
      'Bring the pot to a boil with the lid on, then turn it down to a steady simmer. Cook for about 30 minutes, until the lentils and potatoes are tender.',
      'Press a few potato cubes against the side of the pot with a spoon and stir them back through to thicken the broth.',
      'Stir in the frozen peas and heat through until piping hot. Taste before adding any extra seasoning.',
    ],
  }),
  demo({
    slug: 'ziti', name: 'Sausage & ricotta pasta bake', mealType: 'Dinner', servings: 8,
    time: '1 hr', icon: '🍝', badges: ['Layered bake'],
    sourceUrl: 'https://www.budgetbytes.com/classic-baked-ziti/',
    description: 'Short pasta layered with sausage and tomato sauce, creamy ricotta and browned mozzarella.',
    groups: [
      ['Sauce', ['450g Italian sausage meat', '1 onion, diced', '85g tomato purée', '2 × 400g tins crushed tomatoes', '1 tbsp Italian herb blend', '120ml water']],
      ['Pasta', ['450g ziti or rigatoni', '½ tbsp salt']],
      ['Filling', ['420g ricotta', '100g grated Italian cheese blend', '¼ tsp black pepper']],
      ['Topping', ['200g mozzarella, grated']],
    ],
    steps: [
      'To make the sauce',
      'Brown the sausage meat in a deep frying pan, breaking it up as it cooks. Stir in the onion and cook until soft.',
      'Add the tomato purée, crushed tomatoes, herbs and water. Simmer gently until the sauce is thick and the sausage is cooked through.',
      'To make the pasta',
      'Heat the oven to 180°C. Bring a large pan of water to a boil, add the salt, then cook the ziti for 7–8 minutes so it still has a little bite. Drain well.',
      'To make the filling',
      'Stir the ricotta, grated Italian cheese and black pepper together. Toss the drained pasta with enough of the sausage sauce to lightly coat it.',
      'To assemble',
      'Divide the coated pasta, ricotta filling and remaining sausage sauce into two equal portions each. In a large baking dish, make a layer with one portion of coated pasta, one portion of ricotta filling and one portion of sauce. Repeat those layers, then scatter the mozzarella on top.',
      'Cover loosely with foil and bake for 20 minutes. Take off the foil and grill briefly, watching closely, until the cheese is golden and the bake is piping hot throughout. Let it stand for 5 minutes before serving.',
    ],
  }),
  demo({
    slug: 'tofu', name: 'Crispy sesame tofu', mealType: 'Dinner', servings: 6,
    time: '35 mins', icon: '🧈', badges: ['Crisp coating'],
    sourceUrl: 'https://thewoksoflife.com/sesame-tofu/',
    description: 'Pan-crisped tofu in a sweet-savoury glaze with toasted sesame and spring onion.',
    groups: [
      ['Coating', ['800g extra-firm tofu', '80g cornflour', '35g sesame seeds', '¾ tsp fine sea salt',
        '½ tsp white pepper', '½ tsp garlic powder', '½ tsp onion powder', '60ml vegetable oil']],
      ['Sauce', ['2 garlic cloves, minced', '180ml water', '3 tbsp sugar', '1½ tbsp vegetarian oyster sauce',
        '1 tbsp light soy sauce', '1 tbsp honey', '1 tbsp Shaoxing wine', '1½ tsp rice vinegar',
        '1½ tsp sesame oil', '⅛ tsp white pepper', '2 tsp cornflour', '1 tbsp water']],
      ['To serve', ['1 tsp toasted sesame seeds', '½ spring onion, sliced']],
    ],
    steps: [
      'To make the coating',
      'Drain and pat the tofu dry, then cut it into bite-sized cubes.',
      'Mix the 80g cornflour with the sesame seeds, sea salt, ½ tsp white pepper, garlic powder and onion powder. Coat the tofu cubes and shake off any loose coating.',
      'Heat the vegetable oil in a wide frying pan. Fry the tofu in batches, turning until the coating is golden, then transfer it to a rack.',
      'To make the sauce',
      'Pour off excess oil, leaving a thin film in the pan. Cook the garlic for 1 minute. Add the 180ml water, sugar, oyster sauce, soy sauce, honey, Shaoxing wine, rice vinegar, sesame oil and ⅛ tsp white pepper.',
      'Mix 2 tsp cornflour with 1 tbsp water. Stir the slurry into the simmering sauce until it becomes glossy.',
      'To serve',
      'Toss the tofu in the sauce just before serving. Scatter the toasted sesame seeds and spring onion over the top.',
    ],
  }),
  demo({
    slug: 'peanut-noodles', name: 'Cold peanut & lime noodle salad', mealType: 'Lunch', servings: 4,
    time: '25 mins', icon: '🥗', badges: ['Make-ahead lunch'],
    sourceUrl: 'https://www.budgetbytes.com/cold-peanut-noodle-salad/',
    description: 'Crunchy cabbage, carrot and peanuts with chilled noodles and a sharp lime dressing.',
    groups: [
      ['Dressing', ['3 tbsp peanut butter', '1 tbsp brown sugar', '1 garlic clove, minced', '½ tsp ginger, grated',
        '1 lime, juiced', '2 tsp soy sauce', '60ml neutral oil']],
      ['Salad', ['225g wholewheat spaghetti', '350g red cabbage, finely shredded', '2 carrots, grated',
        '½ bunch coriander, chopped', '4 spring onions, sliced', '65g peanuts, chopped']],
    ],
    steps: [
      'To make the dressing',
      'Whisk the peanut butter with the lime juice and soy sauce. Add the sugar, garlic and ginger, then whisk in the oil until the dressing is smooth.',
      'To make the salad',
      'Cook the spaghetti following the packet instructions. Drain it, rinse under cold water and then drain well again.',
      'Toss the cooled noodles with the shredded cabbage, carrot, spring onions and coriander.',
      'Add the dressing and chopped peanuts right before serving. If the salad is for later, refrigerate the noodles and vegetables separately from the dressing.',
    ],
  }),
  demo({
    slug: 'cheesecake', name: 'Baked vanilla cheesecake', mealType: 'Dessert', servings: 9,
    time: '45 mins + chilling', icon: '🍰', badges: ['Chilled dessert'],
    sourceUrl: 'https://www.kingarthurbaking.com/recipes/easy-cheesecake-recipe',
    description: 'An easy vanilla filling over a buttery biscuit crust. Leave time for it to chill.',
    groups: [
      ['Crust', ['150g digestive biscuit crumbs', '28g icing sugar', '85g butter, melted', '⅛ tsp fine salt']],
      ['Filling', ['450g full-fat cream cheese, room temperature', '133g caster sugar', '2 large eggs, room temperature', '1 tsp vanilla extract']],
    ],
    steps: [
      'Heat the oven to 175°C. Set a 23cm pie dish on a baking tray.',
      'To make the crust',
      'Mix the crumbs with the icing sugar, melted butter and salt. Press the mixture firmly over the bottom and up the sides of the pie dish.',
      'To make the filling',
      'Beat the cream cheese and caster sugar on low speed until smooth. Beat in the eggs one at a time, then stir in the vanilla.',
      'Pour the filling into the biscuit crust and level the top.',
      'Bake for 20 minutes. If the crust is browning quickly, shield the edge with foil. Bake for about 10 minutes more, until the edges are set and the centre has only a slight wobble.',
      'Cool on a rack, then chill in the fridge until firm before slicing.',
    ],
  }),
]
