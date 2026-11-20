export type Dietary = "vegetarian" | "vegan" | "gluten-free" | "dairy-free" | "nut-free";
export type PhotoSlug = "oysters" | "mussels" | "grilled-fish" | "chowder" | "crab" | "scallops" | "salad" | "bread" | "soup" | "pasta" | "steak" | "roast-chicken" | "roasted-vegetables" | "tart" | "chocolate-dessert" | "ice-cream" | "pancakes" | "eggs" | "coffee" | "cocktail" | "wine" | "beer" | "fish-and-chips" | "cheese-board" | "berries" | "pie";
export interface DishData { slug: string; name: string; description: string; price: number; dietary: Dietary[]; photo?: PhotoSlug; soldOut?: boolean }
export interface SectionData { slug: string; title: string; note?: string; dishes: DishData[] }
export interface MenuData { slug: string; title: string; location: "wharf" | "mill" | "point"; service: "brunch" | "dinner" | "drinks" | "all-day" | "seasonal"; intro: string; sections: SectionData[] }

export const menus: MenuData[] = [
  {
    slug: "wharf-dinner",
    title: "Dinner at the Wharf",
    location: "wharf",
    service: "dinner",
    intro: "Dinner every night on the working waterfront at 14 Ropewalk Quay, cooked from whatever the Port Allery day boats brought in that morning.",
    sections: [
      {
        slug: "raw-bar",
        title: "Raw bar",
        note: "Ask about today's oysters",
        dishes: [
          { slug: "wharf-dinner-oysters", name: "Port Allery oysters", description: "On the half shell, shallot mignonette, lemon, grated horseradish", price: 3.5, dietary: ["gluten-free", "dairy-free"], photo: "oysters" },
          { slug: "wharf-dinner-littlenecks", name: "Littlenecks on ice", description: "Raw littleneck clams, cocktail sauce, lemon, cracked black pepper", price: 3, dietary: ["gluten-free", "dairy-free"] },
          { slug: "wharf-dinner-scallop-crudo", name: "Scallop crudo", description: "Raw sea scallops, green apple, chili oil, sea salt, chives", price: 19, dietary: ["gluten-free", "dairy-free"] },
          { slug: "wharf-dinner-raw-platter", name: "Raw bar platter", description: "Six oysters, four clams, chilled shrimp, Jonah crab claws, mignonette, cocktail sauce", price: 42, dietary: ["gluten-free", "dairy-free"] },
        ],
      },
      {
        slug: "small-plates",
        title: "Small plates",
        dishes: [
          { slug: "wharf-dinner-mussels", name: "Mussels in cider", description: "Ashby cider, shallots, crème fraîche, thyme, grilled Mill sourdough", price: 18, dietary: [], photo: "mussels" },
          { slug: "wharf-dinner-crab-toast", name: "Crab toast", description: "Jonah crab, lemon aioli, pickled celery, toasted Mill sourdough", price: 19, dietary: [] },
          { slug: "wharf-dinner-beets", name: "Hollin Farm beets", description: "Roasted beets, whipped feta, toasted hazelnuts, dill, wildflower honey", price: 16, dietary: ["vegetarian", "gluten-free"] },
          { slug: "wharf-dinner-carrots", name: "Charred carrots", description: "Hollin Farm carrots, carrot-top salsa verde, toasted sunflower seeds, lemon", price: 15, dietary: ["vegan", "gluten-free"] },
          { slug: "wharf-dinner-fried-squid", name: "Fried squid", description: "Cornmeal-fried squid, pickled cherry peppers, lemon aioli, parsley", price: 17, dietary: ["dairy-free"], soldOut: true },
          { slug: "wharf-dinner-little-gem", name: "Little gem salad", description: "Little gem lettuce, buttermilk dressing, shaved radish, chives, rye crumbs", price: 14, dietary: ["vegetarian"] },
        ],
      },
      {
        slug: "large-plates",
        title: "Large plates",
        dishes: [
          { slug: "wharf-dinner-hake", name: "Day-boat hake", description: "Day-boat hake, brown butter, charred leeks, capers, crushed potatoes", price: 36, dietary: ["gluten-free"], photo: "grilled-fish" },
          { slug: "wharf-dinner-scallops", name: "Seared scallops", description: "Seared sea scallops, celery root purée, brown butter, apple, sage", price: 42, dietary: ["gluten-free"], photo: "scallops" },
          { slug: "wharf-dinner-lobster-bucatini", name: "Lobster bucatini", description: "Fresh bucatini, Port Allery lobster, tomato, chili, basil, toasted breadcrumbs", price: 39, dietary: [] },
          { slug: "wharf-dinner-chicken", name: "Roast half chicken", description: "Hollin Farm chicken, salsa verde, schmaltz potatoes, bitter greens", price: 32, dietary: ["gluten-free", "dairy-free"], photo: "roast-chicken" },
          { slug: "wharf-dinner-hanger-steak", name: "Grilled hanger steak", description: "Hanger steak, smoked onion, watercress, horseradish cream", price: 40, dietary: ["gluten-free"], photo: "steak" },
          { slug: "wharf-dinner-squash-farro", name: "Squash and farro", description: "Roasted delicata squash, farro, kale, pickled shallot, pumpkin seeds", price: 28, dietary: ["vegan"] },
        ],
      },
      {
        slug: "sides",
        title: "Sides",
        dishes: [
          { slug: "wharf-dinner-potatoes", name: "Crispy fingerlings", description: "Fingerling potatoes, rosemary salt, roasted garlic aioli", price: 10, dietary: ["vegetarian", "gluten-free"] },
          { slug: "wharf-dinner-broccoli", name: "Charred broccoli", description: "Hollin Farm broccoli, chili, garlic, lemon, good olive oil", price: 9, dietary: ["vegan", "gluten-free"] },
        ],
      },
    ],
  },
  {
    slug: "wharf-brunch",
    title: "Weekend brunch at the Wharf",
    location: "wharf",
    service: "brunch",
    intro: "Brunch on Saturdays and Sundays at the Wharf, with Sidony's pastries out of the oven and the harbor just past the windows.",
    sections: [
      {
        slug: "to-start",
        title: "To start",
        dishes: [
          { slug: "wharf-brunch-pastries", name: "Morning pastry basket", description: "Morning bun, cardamom knot, seasonal scone, cultured butter, house jam", price: 12, dietary: ["vegetarian"], photo: "bread" },
          { slug: "wharf-brunch-oysters", name: "Bloody Mary oysters", description: "Port Allery oysters, Bloody Mary granita, celery salt, lemon", price: 3.5, dietary: ["gluten-free", "dairy-free"] },
          { slug: "wharf-brunch-yogurt", name: "Yogurt and berries", description: "Hollin Farm yogurt, mixed berries, honey, oat and seed granola", price: 12, dietary: ["vegetarian", "nut-free"], photo: "berries" },
        ],
      },
      {
        slug: "plates",
        title: "Plates",
        dishes: [
          { slug: "wharf-brunch-pancakes", name: "Buttermilk pancakes", description: "Buttermilk pancakes, blueberry compote, maple syrup, whipped butter", price: 16, dietary: ["vegetarian"], photo: "pancakes" },
          { slug: "wharf-brunch-crab-benedict", name: "Crab Benedict", description: "Poached eggs, Jonah crab, hollandaise, chives, Mill English muffin", price: 24, dietary: [], photo: "eggs" },
          { slug: "wharf-brunch-fish-hash", name: "Smoked haddock hash", description: "Smoked haddock, crispy potatoes, two fried eggs, pickled onion, dill", price: 21, dietary: ["gluten-free"] },
          { slug: "wharf-brunch-breakfast", name: "Wharf breakfast", description: "Two eggs any style, thick-cut bacon, Mill toast, crispy potatoes", price: 17, dietary: [] },
          { slug: "wharf-brunch-omelet", name: "Hollin Farm omelet", description: "Three eggs, spinach, leeks, aged cheddar, small green salad", price: 16, dietary: ["vegetarian", "gluten-free"] },
          { slug: "wharf-brunch-grain-bowl", name: "Farro breakfast bowl", description: "Farro, roasted squash, kale, pickled beets, avocado, tahini dressing", price: 17, dietary: ["vegan"] },
          { slug: "wharf-brunch-chicken-biscuit", name: "Fried chicken biscuit", description: "Buttermilk fried chicken, Mill biscuit, honey butter, hot pickles", price: 18, dietary: [] },
        ],
      },
      {
        slug: "sides",
        title: "Sides",
        dishes: [
          { slug: "wharf-brunch-bacon", name: "Thick-cut bacon", description: "Two slices of thick-cut bacon, maple glaze, black pepper", price: 8, dietary: ["gluten-free", "dairy-free"] },
          { slug: "wharf-brunch-toast", name: "Mill toast", description: "Toasted Mill sourdough, cultured butter, Sidony's seasonal jam", price: 8, dietary: ["vegetarian"] },
        ],
      },
    ],
  },
  {
    slug: "mill-dinner",
    title: "Dinner at the Mill",
    location: "mill",
    service: "dinner",
    intro: "Dinner Tuesday through Sunday in the old grain mill on the Ashby river, cooked over the wood-fired hearth and served with bread from our own ovens.",
    sections: [
      {
        slug: "bakery",
        title: "From the bakery",
        note: "Baked here every morning",
        dishes: [
          { slug: "mill-dinner-sourdough", name: "Mill sourdough", description: "Warm sourdough loaf, cultured butter, flaky sea salt", price: 8, dietary: ["vegetarian", "nut-free"], photo: "bread" },
          { slug: "mill-dinner-flatbread", name: "Hearth flatbread", description: "Blistered flatbread, Hollin Farm greens, ricotta, garlic, chili honey", price: 16, dietary: ["vegetarian"] },
          { slug: "mill-dinner-cheese-board", name: "Cheese board", description: "Three local cheeses, honeycomb, pickled pear, seeded crackers", price: 21, dietary: ["vegetarian"], photo: "cheese-board" },
        ],
      },
      {
        slug: "small-plates",
        title: "Small plates",
        dishes: [
          { slug: "mill-dinner-squash-soup", name: "Roasted squash soup", description: "Hearth-roasted squash, brown butter, crispy sage, toasted pumpkin seeds", price: 13, dietary: ["vegetarian", "gluten-free"] },
          { slug: "mill-dinner-liver-mousse", name: "Chicken liver mousse", description: "Chicken liver mousse, port jelly, pickled shallots, grilled Mill bread", price: 15, dietary: [] },
          { slug: "mill-dinner-bitter-leaves", name: "Bitter leaf salad", description: "Radicchio, endive, pear, aged cheddar, toasted walnuts, cider vinaigrette", price: 15, dietary: ["vegetarian", "gluten-free"] },
          { slug: "mill-dinner-leeks", name: "Ember-roasted leeks", description: "Ember-roasted leeks, mustard vinaigrette, chopped egg, chives", price: 14, dietary: ["vegetarian", "gluten-free"] },
        ],
      },
      {
        slug: "hearth",
        title: "From the hearth",
        note: "Cooked over oak and apple wood",
        dishes: [
          { slug: "mill-dinner-pork-chop", name: "Hearth pork chop", description: "Bone-in pork chop, cider glaze, roasted apples, braised red cabbage", price: 38, dietary: ["gluten-free", "dairy-free"] },
          { slug: "mill-dinner-sirloin", name: "Grilled sirloin", description: "Grass-fed sirloin, bone marrow butter, charred onions, watercress", price: 42, dietary: ["gluten-free"] },
          { slug: "mill-dinner-trout", name: "Whole river trout", description: "Ashby river trout, brown butter, toasted hazelnuts, lemon, soft herbs", price: 34, dietary: ["gluten-free"], soldOut: true },
          { slug: "mill-dinner-roast-vegetables", name: "Hearth-roasted roots", description: "Hollin Farm roots and squash, charred onion, smoked almond sauce, herbs", price: 26, dietary: ["vegan", "gluten-free"], photo: "roasted-vegetables" },
          { slug: "mill-dinner-pappardelle", name: "Lamb pappardelle", description: "Hand-cut pappardelle, slow-braised lamb ragù, rosemary, pecorino", price: 31, dietary: [], photo: "pasta" },
        ],
      },
      {
        slug: "sides",
        title: "Sides",
        dishes: [
          { slug: "mill-dinner-ember-potatoes", name: "Ember potatoes", description: "Coal-roasted potatoes, crème fraîche, chives, flaky salt", price: 10, dietary: ["vegetarian", "gluten-free"] },
          { slug: "mill-dinner-hearth-greens", name: "Hearth greens", description: "Wood-grilled kale and chard, garlic, chili, lemon, olive oil", price: 9, dietary: ["vegan", "gluten-free"] },
        ],
      },
      {
        slug: "dessert",
        title: "Dessert",
        note: "From Sidony Rusk's pastry kitchen",
        dishes: [
          { slug: "mill-dinner-apple-tart", name: "Brown butter apple tart", description: "Brown butter apple tart, cider caramel, crème fraîche", price: 12, dietary: ["vegetarian"], photo: "tart" },
          { slug: "mill-dinner-chocolate-pot", name: "Chocolate pot de crème", description: "Dark chocolate pot de crème, sea salt, whipped cream, shortbread", price: 12, dietary: ["vegetarian"] },
        ],
      },
    ],
  },
  {
    slug: "mill-drinks",
    title: "Drinks at the Mill",
    location: "mill",
    service: "drinks",
    intro: "The Mill bar, by the old millstones, pours Pell Okafor's cocktails alongside wine, beer and cider from up and down the Calder Coast.",
    sections: [
      {
        slug: "cocktails",
        title: "Cocktails",
        dishes: [
          { slug: "mill-drinks-old-fashioned", name: "Millrace Old Fashioned", description: "Rye whiskey, maple syrup, black walnut bitters, orange peel", price: 15, dietary: ["vegan"], photo: "cocktail" },
          { slug: "mill-drinks-granary-sour", name: "Granary Sour", description: "Applejack, lemon, spiced pear syrup, egg white, fresh nutmeg", price: 15, dietary: ["vegetarian", "gluten-free"] },
          { slug: "mill-drinks-ashby-spritz", name: "Ashby Spritz", description: "Elderflower, dry vermouth, sparkling cider, lemon peel, soda", price: 14, dietary: ["vegan", "gluten-free"] },
          { slug: "mill-drinks-hearthside", name: "The Hearthside", description: "Mezcal, smoked honey, grapefruit, lime, chili salt rim", price: 16, dietary: ["gluten-free", "dairy-free"] },
        ],
      },
      {
        slug: "zero-proof",
        title: "Zero-proof",
        dishes: [
          { slug: "mill-drinks-garden-tonic", name: "Garden Tonic", description: "Cucumber, dill, lime, house tonic syrup, soda, sea salt", price: 9, dietary: ["vegan", "gluten-free"] },
          { slug: "mill-drinks-cider-shrub", name: "Spiced Cider Shrub", description: "Apple cider vinegar shrub, fresh ginger, cinnamon, sparkling water", price: 8, dietary: ["vegan", "gluten-free"] },
        ],
      },
      {
        slug: "wine",
        title: "Wine by the glass",
        dishes: [
          { slug: "mill-drinks-pet-nat", name: "Tidewater pét-nat rosé", description: "Sparkling rosé from Tidewater Vineyards, wild strawberry, bright and dry", price: 14, dietary: ["gluten-free"] },
          { slug: "mill-drinks-chenin", name: "Ashby Hill chenin blanc", description: "Chenin blanc from Ashby Hill Cellars, quince, beeswax, lemon zest", price: 15, dietary: ["gluten-free"], photo: "wine" },
          { slug: "mill-drinks-cabernet-franc", name: "Holloway Ridge cabernet franc", description: "Cabernet franc, served lightly chilled, red currant, pepper, graphite", price: 16, dietary: ["gluten-free"] },
        ],
      },
      {
        slug: "beer-and-cider",
        title: "Beer and cider",
        dishes: [
          { slug: "mill-drinks-pale-ale", name: "Weir Street pale ale", description: "Draft pale ale from Weir Street Brewing, citrus, pine, dry finish", price: 8, dietary: ["vegan"], photo: "beer" },
          { slug: "mill-drinks-dry-cider", name: "Hollin Farm dry cider", description: "Orchard apples, wild-fermented, bone dry, lightly sparkling, on draft", price: 9, dietary: ["vegan", "gluten-free"] },
          { slug: "mill-drinks-oatmeal-stout", name: "Weir Street oatmeal stout", description: "Oatmeal stout from Weir Street Brewing, coffee, dark chocolate, roasted malt", price: 9, dietary: [] },
        ],
      },
    ],
  },
  {
    slug: "point-all-day",
    title: "The Point, all day",
    location: "point",
    service: "all-day",
    intro: "Order at the counter, then take it out to the deck on the dunes at Sandpiper Point. Open all day in season, Thursday to Sunday in winter.",
    sections: [
      {
        slug: "chowder-and-starters",
        title: "Chowder and starters",
        dishes: [
          { slug: "point-all-day-clam-chowder", name: "Clam chowder", description: "Chopped quahogs, potatoes, salt pork, cream, thyme, oyster crackers", price: 9, dietary: [], photo: "chowder" },
          { slug: "point-all-day-corn-chowder", name: "Sweet corn chowder", description: "Sweet corn, potatoes, leeks, cream, chives, black pepper", price: 8, dietary: ["vegetarian", "gluten-free"] },
          { slug: "point-all-day-steamers", name: "Steamers and broth", description: "Steamed soft-shell clams, clam broth, drawn butter, lemon", price: 22, dietary: ["gluten-free"], soldOut: true },
        ],
      },
      {
        slug: "fried",
        title: "Fried",
        note: "Served with slaw and lemon",
        dishes: [
          { slug: "point-all-day-fried-clams", name: "Whole-belly fried clams", description: "Whole-belly clams in cornmeal batter, tartar sauce, hand-cut fries", price: 32, dietary: [] },
          { slug: "point-all-day-fish-and-chips", name: "Fish and chips", description: "Beer-battered haddock, hand-cut fries, cabbage slaw, tartar sauce", price: 22, dietary: [], photo: "fish-and-chips" },
          { slug: "point-all-day-clam-cakes", name: "Clam cakes", description: "Half dozen clam fritters, lemon wedges, tartar sauce for dipping", price: 11, dietary: [] },
          { slug: "point-all-day-fries", name: "Hand-cut fries", description: "Fresh-cut potatoes, sea salt, malt vinegar on the side", price: 6, dietary: ["vegan"] },
        ],
      },
      {
        slug: "sandwiches",
        title: "Sandwiches",
        dishes: [
          { slug: "point-all-day-lobster-roll", name: "Lobster roll", description: "Chilled lobster, lemon mayo, celery, chives, toasted split-top bun", price: 34, dietary: [] },
          { slug: "point-all-day-fish-sandwich", name: "Fried fish sandwich", description: "Fried haddock, tartar sauce, shredded lettuce, pickles, potato bun", price: 17, dietary: [] },
          { slug: "point-all-day-crab-melt", name: "Crab melt", description: "Jonah crab, aged cheddar, sliced tomato, griddled Mill sourdough", price: 19, dietary: [], photo: "crab" },
          { slug: "point-all-day-halloumi", name: "Grilled halloumi sandwich", description: "Grilled halloumi, roasted peppers, arugula, basil pesto, Mill ciabatta", price: 15, dietary: ["vegetarian"] },
        ],
      },
      {
        slug: "salads",
        title: "Salads",
        dishes: [
          { slug: "point-all-day-point-salad", name: "Point salad", description: "Hollin Farm greens, cucumber, radish, sunflower seeds, lemon vinaigrette", price: 12, dietary: ["vegan", "gluten-free"], photo: "salad" },
          { slug: "point-all-day-tomato-salad", name: "Tomato and corn salad", description: "Ripe tomatoes, grilled corn, basil, red onion, feta, olive oil", price: 13, dietary: ["vegetarian", "gluten-free"] },
        ],
      },
      {
        slug: "soft-serve",
        title: "Soft serve",
        dishes: [
          { slug: "point-all-day-soft-serve", name: "Soft serve", description: "Vanilla or Hollin Farm strawberry soft serve, in a cone or cup", price: 6, dietary: ["vegetarian"], photo: "ice-cream" },
        ],
      },
    ],
  },
  {
    slug: "winter-tasting",
    title: "Winter tasting menu",
    location: "wharf",
    service: "seasonal",
    intro: "Eight courses from the Wharf kitchen, served through the winter months in the dining room or the Loft. $95 per person, with a wine pairing from Pell Okafor for $55 more.",
    sections: [
      {
        slug: "courses",
        title: "The menu",
        note: "For the whole table, please",
        dishes: [
          { slug: "winter-tasting-oyster", name: "Oyster and cucumber", description: "Port Allery oyster, pressed cucumber, horseradish, dill oil", price: 0, dietary: ["gluten-free", "dairy-free"] },
          { slug: "winter-tasting-rye", name: "Rye and trout", description: "Warm Mill rye, cultured butter, smoked trout rillettes, pickled onion", price: 0, dietary: [] },
          { slug: "winter-tasting-celery-root", name: "Celery root soup", description: "Celery root soup, brown butter, chives, toasted hazelnuts", price: 0, dietary: ["vegetarian", "gluten-free"] },
          { slug: "winter-tasting-scallop", name: "Scallop and squash", description: "Seared sea scallop, butternut squash, brown butter, crisp sage", price: 0, dietary: ["gluten-free"], photo: "scallops" },
          { slug: "winter-tasting-hake", name: "Hake and mussels", description: "Day-boat hake, mussels, saffron broth, leeks, new potatoes", price: 0, dietary: ["gluten-free", "dairy-free"] },
          { slug: "winter-tasting-duck", name: "Duck and parsnip", description: "Roast duck breast, parsnip purée, braised red cabbage, juniper jus", price: 0, dietary: ["gluten-free"] },
          { slug: "winter-tasting-cheese", name: "Winter cheese", description: "Aged Calder Coast cheddar, quince paste, oat crackers", price: 0, dietary: ["vegetarian"] },
          { slug: "winter-tasting-chocolate", name: "Chocolate and pear", description: "Dark chocolate cake, poached pear, crème fraîche, cocoa nibs", price: 0, dietary: ["vegetarian"], photo: "chocolate-dessert" },
        ],
      },
    ],
  },
];
