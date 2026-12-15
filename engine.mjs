export const stores = ['新街口','夫子庙','河西','鼓楼','江宁','仙林','奥体','雨花台']
const shifts = [-22,6,-14,-8,12,-5,-17,3]
export const sales = stores.flatMap((name,i) =>
  Array.from({length:60},(_,day)=>{
    const orders = Math.round((110+i*13+Math.sin(day*1.7+i)*12)*(day<30?1:1+shifts[i]/100))
    const price = 24+i+(day<30?0:i%3-1)
    return {name,day,orders,revenue:orders*price}
  })
)
export function analyze(question){
  const period=question.normalize('NFKC').match(/([+−-]?\s*\d+(?:\.\d+)?)\s*天/)
  const days=period ? Number(period[1].trim()) : 30
  if(!Number.isInteger(days)||days<1||days>30)
    throw Error('请输入 1 到 30 的整数天数。共 60 天模拟数据，环比需要两个等长周期。')
  const metric = /订单|单量/.test(question)?'orders':'revenue'
  const up = /增长|上升|增加/.test(question)
  const limit = Number(question.match(/(\d+)\s*家/)?.[1]||5)
  const selected = stores.filter(name=>question.includes(name))
  if(!selected.length && !/营业额|销售额|收入|订单|单量|门店|下降|增长|下滑/.test(question)) throw Error('请指定门店、营业额或订单量。')
  const totals = rows=>rows.reduce((sum,row)=>({orders:sum.orders+row.orders,revenue:sum.revenue+row.revenue}),{orders:0,revenue:0})
  const rows=(selected.length?selected:stores).map(name=>{
    const data=sales.filter(row=>row.name===name)
    const prev=totals(data.slice(-2*days,-days)), now=totals(data.slice(-days))
    const delta=100*(now[metric]/prev[metric]-1)
    return {name,prev,now,delta}
  }).filter(r=>selected.length || (up?r.delta>0:/下降|下滑|减少/.test(question)?r.delta<0:true))
  rows.sort((a,b)=>up?b.delta-a.delta:a.delta-b.delta)
  return {days,metric,rows:rows.slice(0,limit)}
}
export const docs=[
  ['审核操作手册 §2','重复审核与冲突','两名审核员同时处理同一条记录时，先提交的结果生效。后提交的请求返回 409。请刷新页面查看最新审核结果，避免重复提交。'],
  ['门店经营口径 §1','营业额与客单价','本演示的营业额等于订单量乘以客单价。环比以紧邻的前一个等长周期为基准。样例未计入退款。'],
  ['导出规范 §3','导出账号到 CSV','只导出状态为启用的账号。停用和待启用账号都应排除。首行必须为 name,status。'],
  ['提交流程 §4','代码验收','测试失败时禁止提交。如果验收通过后代码又被修改，需要重新运行测试并确认 Git 差异。']
]
export function search(q){
  const clean=s=>s.toLowerCase().replace(/[^a-z0-9一-龥]/g,'')
  const key=clean(q).replace(/怎么办|怎么处理|如何|什么是/g,'')
  const grams=[...new Set(Array.from({length:Math.max(0,key.length-1)},(_,i)=>key.slice(i,i+2)))]
  return docs.map(([source,title,body])=>{
    const match=s=>grams.filter(g=>clean(s).includes(g)).length
    return {source,title,body,score:match(title)*3+match(body)}
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,2)
}
const positive=['精彩','喜欢','流畅','好看','自然','惊艳','细腻','感人','有趣','不错','好棒','棒极了','棒','太好了','很好','真好','给力','优秀','好评','好赞','超赞','赞了','爱了','绝了','好听','上头','推荐','满意','👍','😍']
const negative=['拖沓','生硬','无聊','出戏','失望','难看','糟糕','差劲','差评','太差','很差','太烂','烂透了','垃圾','讨厌','尴尬','难听','劝退','👎']
const phrases=[...positive,...negative].sort((a,b)=>b.length-a.length)
const opinion=new RegExp('(不|没|并非|不是)?(?:那么|特别|非常|怎么|太|真|很|超)?('+phrases.join('|')+')(?:啦|啊|呀|了)?','gu')
export function sentiment(text){
  const hits=[]
  let good=false,bad=false
  for(const [phrase,negation,term] of text.matchAll(opinion)){
    hits.push(phrase)
    if(positive.includes(term)!==Boolean(negation))good=true
    else bad=true
  }
  return {hits,label:good&&bad?'褒贬并存':good?'偏正面':bad?'偏负面':'缺少明确情绪词'}
}

export function exportPreview(header,activeOnly){
  const accounts=[['Lin','active'],['Yan','disabled'],['Zhou','pending'],['He','active']]
  const csv=accounts.filter(r=>!activeOnly||r[1]==='active').map(r=>r.join(','))
  if(header)csv.unshift('name,status')
  return {csv:csv.join('\n'),ok:csv.join('\n')==='name,status\nLin,active\nHe,active'}
}
export function review(current,expected,decision,guard=true){
  if(guard&&(current.version!==expected||current.status!=='待审核'))return {code:409,current}
  return {code:200,current:{version:current.version+1,status:decision}}
}
