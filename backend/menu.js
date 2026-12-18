export const areas = ['Koramangala','Indiranagar','HSR Layout','Whitefield','Jayanagar'];
export const categories=['All','Burgers','Pizza','Biryani','Bowls','Wraps','Snacks','Drinks','Desserts'];
export const steps=['Order placed','Preparing','Packed','Out for delivery','Delivered'];
// Price in whole INR. Ratings, times and service areas are demo data.
export const menu=[
 ['biryani','Chicken Dum Biryani',199,14,4.9,3,0,'Fragrant basmati, slow-cooked chicken, fried onions and mint.','spicy rice lunch biryani biriyani desi filling chicken protein chawal hyderabadi'],
 ['burger','Crispy Chicken Burger',169,11,4.8,1,0,'Chicken patty, cheddar, onion and house sauce on a toasted bun.','burger chicken cheese cheesy american protein spicy grilled crispy fast food'],
 ['pizza2','Margherita Pizza',189,15,4.8,2,1,'A blistered thin crust with mozzarella, basil and tomato sauce.','pizza italian tomato cheese cheesy share margarita margherita'],
 ['paneer','Paneer Butter Masala',149,12,4.7,4,1,'Soft paneer simmered in a creamy tomato gravy with kasuri methi.','paneer makhani gravy creamy indian curry desi dinner protein cottage cheese'],
 ['roll','Chicken Tikka Wrap',139,10,4.8,5,0,'A warm wrap with grilled chicken, crunchy slaw and mint mayo.','roll wrap chicken protein handheld kathi snack spicy tikka'],
 ['bowl','Tofu Power Bowl',179,12,4.7,4,1,'Tofu, corn, cabbage, greens and a sesame dressing.','healthy light fresh salad fitness protein tofu greens vegetables bowl lunch'],
 ['fries','Loaded Garlic Fries',99,9,4.8,6,1,'Golden potato fries with creamy garlic sauce and herbs.','potato fries crispy snack crunchy aloo salty cheesy chips finger food'],
 ['coffee','Iced Latte',89,8,4.9,7,1,'Fresh espresso over ice with chilled milk.','cold iced coffee latte drink refreshing beverage caffeine thanda'],
 ['burger3','The Smash Combo',249,15,4.9,1,0,'Double chicken smash burger, melted cheese and a side of crispy fries.','chicken double burger fries combo meal filling american cheesy'],
 ['chicken','Butter Chicken',179,14,4.7,4,0,'Tandoori chicken in a velvety tomato and butter sauce.','chicken protein curry desi gravy creamy makhani dinner indian'],
 ['brownie','Fudge Brownie',79,8,4.9,8,1,'Rich chocolate square with a crackly top and soft centre.','chocolate brownie fudge sweet dessert meetha cocoa'],
 ['pizza','Garden Veg Pizza',219,16,4.6,2,1,'Peppers, mushrooms, olives and mozzarella on a thin crust.','pizza italian share cheese cheesy mushroom veggie olives'],
 ['salad','Garden Crunch Bowl',129,10,4.6,4,1,'Avocado, chickpeas, peppers and cucumber with lime dressing.','healthy salad bowl light diet greens avocado fresh veggies chana'],
 ['noodles','Chilli Egg Ramen',159,13,4.7,4,0,'Springy noodles, egg, scallions and chilli broth.','spicy ramen egg noodles hot soup asian bowl mirchi'],
 ['sandwich','Grilled Cheese Toastie',109,9,4.6,6,1,'Grilled bread, melted cheese and a tangy chutney dip.','sandwich toast snack cheese cheesy bread breakfast'],
 ['cake','Chocolate Cake',119,9,4.8,8,1,'A slice of chocolate sponge with whipped cocoa ganache.','cake sweet chocolate dessert pastry meetha celebration'],
 ['dosa','Masala Dosa',69,8,4.7,6,1,'Golden dosa with spiced potato and coconut chutney.','south indian dosa breakfast light snack nashta healthy mild'],
 ['taco','Fiery Chicken Tacos',159,12,4.7,5,0,'Two soft tortillas with spiced chicken, salsa and lime.','tacos mexican spicy wrap chicken protein hot mirchi'],
 ['burger2','Garden Stack Burger',149,11,4.7,1,1,'A vegetable patty, lettuce, tomato and spicy mustard sauce.','burger vegetable veggie potato aloo tikki snack american spicy hot mustard'],
 ['pasta','Penne Arrabbiata',159,13,4.6,4,1,'Penne in slow-simmered tomato sauce with chilli and basil.','italian pasta penne spicy tomato red sauce bowl']
].map(([id,name,price,time,rating,cat,veg,desc,tags])=>({id,name,price,time,rating,cat,veg,desc,tags}));
export const delay=area=>[0,1,2,3,1][areas.indexOf(area)]||0;
