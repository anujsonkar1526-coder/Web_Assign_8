import {menu,delay} from './menu.js'
// A small local multinomial naive Bayes model. Each row contains labelled
// examples of a craving and the relevant catalogue tags.
const examples=[
 ['healthy light fresh','eat clean healthy nutritious diet|something light fitness fresh salad|halka halka phulka khana greens low calorie'],
 ['sweet dessert chocolate','something sweet dessert sugary|chocolate treat after dinner|meetha mitha mithai kuch meetha cake'],
 ['spicy hot','spicy hot fiery extra chilli|teekha tikha chatpata mirchi masaledar|chilli heat hot and spicy'],
 ['protein','protein gym workout post workout|high protein muscle gains|proteins protein rich'],
 ['filling lunch dinner','big meal filling lunch starving|hungry dinner proper meal bhook lagi hai|hearty heavy meal full lunch'],
 ['snack breakfast','quick bite snack snacks bites|something small breakfast nashta nasta|munchies munching evening snack'],
 ['cold coffee drink','thirsty cold drink something refreshing|coffee cold drinks caffeine iced|thanda peena hai refreshing beverage'],
 ['desi indian','indian desi ghar ka khana|traditional indian curry home style|north indian punjabi south indian'],
 ['cheesy cheese','cheesy comfort food cheese|melted cheese loaded cheesy|cheese lovers comfort'],
 ['crispy crunchy','crispy crunchy fried crunch|fried crispy crunchy snacks|crisp kurkura']
]
const words=s=>(s.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>!['the','a','an','something','and','hai','ka','kuch','me','for','i','my','food','khana'].includes(w))
const vocab=new Set()
const model=examples.map(([tags,text])=>{
 const freq=new Map(), tokens=words(text)
 for(const w of tokens){vocab.add(w);freq.set(w,(freq.get(w)||0)+1)}
 return {tags:tags.split(' '),freq,n:tokens.length}
})
function predict(tokens){
 const known=tokens.filter(t=>vocab.has(t));if(!known.length)return []
 const logits=model.map(m=>known.reduce((s,t)=>s+Math.log((1+(m.freq.get(t)||0))/(m.n+vocab.size)),0))
 const probability=logits.map(x=>Math.exp(x-Math.max(...logits)))
 const sum=probability.reduce((a,b)=>a+b,0)
 return model.map((m,i)=>({tags:m.tags,p:probability[i]/sum})).sort((a,b)=>b.p-a.p)
}
export function recommend(raw,area,catalogue=menu){
 const s=raw.toLowerCase().replace(/non[ -]?veg(etarian)?/g,'nonveg').replace(/no meat|without meat|meat.free/g,'vegetarian')
 const veg=/\b(veg|vegetarian|shakahari)\b|शाकाहारी/.test(s)
 const non=/\bnonveg\b/.test(s)
 const minutes=Number(s.match(/(\d+)\s*(?:mins?|minutes?|मिनट)\b/)?.[1]??Infinity)
 const money=s.replace(/\d+\s*(mins?|minutes?|मिनट)\b/g,'')
 const budget=Number(money.match(/(?:₹|rs\.?|inr|under|below|within|budget|max|up to|less than)\s*(\d+)/)?.[1]??money.match(/(\d+)\s*(?:rupees|rs|ke|rupaye|mein|me\b|तक)/)?.[1]??Infinity)
 const mild=/not spicy|no spice|mild|less spicy/.test(s)
 const tokens=words(s.replace(/तीखा/g,'spicy').replace(/मीठा/g,'sweet').replace(/कॉफी/g,'coffee').replace(/burgers/g,'burger').replace(/pizzas/g,'pizza').replace(/wraps/g,'wrap').replace(/desserts/g,'dessert').replace(/chocolatey/g,'chocolate'))
 const guesses=predict(tokens)
 const tags=catalogue.map(d=>words(d.tags+' '+d.name))
 const terms=tokens.filter(t=>tags.some(row=>row.includes(t)))
 const criteria=[veg&&'Veg only',non&&'Non-veg',isFinite(budget)&&'Up to ₹'+budget,isFinite(minutes)&&'Within '+minutes+' min',mild?'Mild':guesses[0]?.tags[0]].filter(Boolean)
 const ranked=catalogue.map((d,i)=>{
  const set=tags[i], direct=terms.filter(t=>set.includes(t)).length
  const affinity=guesses.reduce((sum,g)=>sum+(g.tags.some(t=>set.includes(t))?g.p:0),0)
  return {...d,score:direct*3+affinity,match:direct>0||guesses.slice(0,2).some(g=>g.p>.14&&g.tags.some(t=>set.includes(t)))}
 }).filter(d=>(!veg||d.veg)&&(!non||!d.veg)&&(!mild||!d.tags.includes('spicy'))&&d.price<=budget&&d.time+delay(area)<=minutes)
 .filter(d=>d.match||(!terms.length&&!guesses.length&&criteria.length))
 .sort((a,b)=>b.score-a.score||(s.includes('cheap')?a.price-b.price:b.rating-a.rating))
 return {criteria,ids:ranked.slice(0,6).map(d=>d.id)}
}
