import { readFileSync, writeFileSync } from 'node:fs'

const owner = process.env.GITHUB_REPOSITORY_OWNER || 'Shuang-Liao'
const projects = ['im', 'k8s-test-webapi-gitops']

async function get(path) {
  const response = await fetch('https://api.github.com/' + path, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'github-profile',
      ...(process.env.GH_TOKEN ? {Authorization: 'Bearer ' + process.env.GH_TOKEN} : {}) }
  })
  if (!response.ok) throw Error(path + ' returned HTTP ' + response.status)
  return response.json()
}

const repos = []
for (let page = 1; ; page++) {
  const batch = await get('users/' + owner + '/repos?type=owner&per_page=100&page=' + page)
  repos.push(...batch.filter(repo => !repo.private && repo.owner.login === owner))
  if (batch.length < 100) break
}

const languages = Object.create(null)
for (const name of projects) {
  if (!repos.some(repo => repo.name === name && !repo.fork)) throw Error('Check project visibility: ' + name)
  const data = await get('repos/' + owner + '/' + name + '/languages')
  for (const [lang, bytes] of Object.entries(data)) languages[lang] = (languages[lang] || 0) + bytes
}

const snake = readFileSync('dist/snake.svg', 'utf8')
for (const [name, data] of Object.entries(render(snake, repos, languages))) {
  writeFileSync('dist/' + name, data)
}

function render(snake, repos, languages) {
  const files = {}
  const days = [...snake.matchAll(/<rect class="c c\d+" x="(\d+)"/g)]
  const weeks = new Set(days.map(match => match[1])).size
  if (!snake.includes('class="c"') || !snake.includes('@keyframes')) throw Error('Invalid calendar')
  const stars = repos.filter(r=>!r.fork).reduce((n, repo) => n + repo.stargazers_count, 0)
  const ranked = Object.entries(languages).sort((a,b) => b[1] - a[1])
  const total = ranked.reduce((n, [,size]) => n + size, 0)
  if (!total) throw Error('No language data')
  const parts = ranked.length > 6 ? [...ranked.slice(0,5), ['Other',ranked.slice(5).reduce((n,[,size])=>n+size,0)]] : ranked
  const colors = {Vue:'#3ba77c', 'C#':'#9562d4', TypeScript:'#3178c6', JavaScript:'#e6be38', Python:'#4d8cb7', Other:'#a89d90'}
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const svg = (w,h,label,body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escape(label)}"><title>${escape(label)}</title><g font-family="Segoe UI, Arial, sans-serif">${body}</g></svg>\n`
  const darkSnake = snake.replaceAll('#132548','#f7e5cf').replaceAll('#d5cdbe','#343943').replaceAll('#f2cac4','#743d3e').replaceAll('#e69e92','#b65343').replaceAll('#db7261','#e97d61').replaceAll('#d24f39','#ffb58a')
  files['snake-dark.svg'] = darkSnake
  for (const night of [false,true]) {
    const theme = night ? 'dark' : 'light'
    const ink = night ? '#ffead9' : '#51291e'
    const muted = night ? '#d6bbad' : '#725045'
    const line = night ? '#684436' : '#efc7ad'
    const red = night ? '#ff9965' : '#d95522'
    const paper = night ? '#32201c' : '#ffe1c7'
    const mono = 'font-family="Consolas, Menlo, monospace"'
    const text = (x,y,s,size=14,fill=muted,weight=400,more='') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" ${more}>${escape(s)}</text>`
    const path = (d,stroke=ink,width=1.6,attrs='') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${attrs}/>`
    const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
    const panel = (w,h) => `<rect x=".5" y=".5" width="${w-1}" height="${h-1}" fill="${night ? '#251b19' : '#fff9f3'}" stroke="${line}"/>`
    const save = (name,w,h,label,body) => { files[`${name}-${theme}.svg`] = svg(w,h,label,body) }

    // A halftone waveform drawn from both edges towards the prompt.
    let field = ''
    for (let side=0;side<2;side++) {
      let trace = ''
      for(let i=0;i<=40;i++) {
        const x = side ? 880-i*5 : i*5
        const amp = 1-i/40
        const y = 110 + (side ? -1 : 1)*amp*(56*Math.sin(i/6+0.5)+19*Math.cos(i/2.8))
        trace += (i?'L':'M')+x+' '+y.toFixed(1)
        const radius = 8 + 98*amp
        field += path(`M${x} ${(y-radius).toFixed(1)}v${(2*radius).toFixed(1)}`,red,2,`opacity="${(.06+.21*amp).toFixed(2)}" stroke-dasharray=".2 5"`)
      }
      field += path(trace,red,1.9,'opacity=".54"')+dot(side?680:200,110,3.5,red)
    }
    save('banner',880,220,'Shuang,Liao',`<style>.cursor{animation:blink 1.15s steps(1) infinite}@keyframes blink{50%{opacity:0}}@media(prefers-reduced-motion:reduce){.cursor{animation:none}}</style><rect width="880" height="220" fill="${paper}"/>`+
      field+path('M227 94l16 16-16 16',red,6)+text(437,128,'Shuang,Liao',58,ink,700,mono+' text-anchor="middle" textLength="348" lengthAdjust="spacingAndGlyphs"')+
      `<rect class="cursor" x="631" y="134" width="30" height="6" fill="${red}"/>`)

    const stack = path('M9 10L2 18l7 8M345 10l7 8-7 8',red,2.5)+
      text(48,25,'C#',21,muted,700,'text-anchor="middle"')+text(97,24,'.NET',16,muted,700,'text-anchor="middle"')+
      `<path fill="${muted}" d="M130 5h8l9 15 9-15h8l-17 29zM139 5h5l3 5 3-5h5l-8 13z"/><rect x="181" y="3" width="30" height="30" rx="3" fill="${muted}"/>`+text(185,29,'TS',17,night?'#10151b':'white',700)+
      `<g transform="translate(227 5)" fill="${muted}">${[0,1,2,3,4,7,8,9,14].map(i=>`<rect x="${i%6*5}" y="${11-Math.floor(i/6)*5}" width="4" height="4"/>`).join('')}<path d="M-1 16h24q6 0 5-4q-3-3-1-7q5 1 5 6q3-2 6 0q-2 5-8 5q-5 12-18 12Q0 28-1 16"/></g>`+
      `<g transform="translate(302 18)">${path('M0-16 13-9 16 4 7 15H-7L-16 4-13-9Z',muted,2)}<circle r="8.5" fill="none" stroke="${muted}" stroke-width="2.2"/>${Array.from({length:7},(_,i)=>path('M0-2V-12',muted,2,`transform="rotate(${(i*360/7).toFixed(2)})"`)).join('')}${dot(0,0,3,muted)}</g>`
    save('stack',354,36,'C#, .NET, Vue, TypeScript, Docker, Kubernetes',stack)
    const project = (name,title,desc,detail,lang,tags) => {
      const n = repos.find(repo=>repo.name===name)
      if (!n) throw Error('Missing project '+name)
      const repoIcon = path('M24 34V20q0-2 2-2h12v16H26a2 2 0 1 1 0-4h12M28 21v6',muted)
      const arrow = path('M357 33l12-12m-10 0h10v10',red,1.8)
      const star = path('M344 118l2.2 4.7 5.2.7-3.8 3.7.9 5.2-4.5-2.5-4.6 2.5.9-5.2-3.8-3.7 5.2-.7Z',muted,1.4)
      save(name,396,154,title+' · '+desc,panel(396,154)+repoIcon+text(49,33,title,18,ink,600)+arrow+
        text(24,65,desc,15,ink,500)+text(24,88,detail,13.5)+dot(30,126,5.5,colors[lang])+text(43,131,lang,13,muted,600)+
        text(88,131,tags,13)+star+text(357,131,n.stargazers_count,13))
    }
    project('im','im','跨端即时通讯系统','Web, mobile and Windows chat with SignalR','Vue','.NET 8   ·   ABP   ·   Electron')
    project('k8s-test-webapi-gitops','k8s-test-webapi-gitops','从代码提交到 Kubernetes 部署','A GitOps demo for a .NET 10 Web API','C#','GitHub Actions   ·   Argo CD')
    const stats = [['Public repositories',repos.length],['Non-fork repositories',repos.filter(r=>!r.fork).length],['Stars on non-forks',stars],['Active days',days.length]]
    const icons = ['M1 14V3q0-2 2-2h10v13H3a2 2 0 1 1 0-4h10M5 4v3','M4 5v6m0-4h5q3 0 3-3M2 3a2 2 0 1 0 4 0a2 2 0 1 0-4 0M2 13a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 3a2 2 0 1 0 4 0a2 2 0 1 0-4 0','M8 1l2.3 4.6 5 .8-3.7 3.5.9 5.1L8 12.6 3.5 15l.9-5.1L.7 6.4l5-.8Z','M1 8h3l2-6 4 12 2-6h3']
    let rows = stats.map(([title,value],i)=>path(icons[i],muted,1.45,`transform="translate(25 ${55+i*30})"`)+text(52,68+i*30,title,14,muted,500)+text(249,68+i*30,value,15,ink,700,'text-anchor="end"')).join('')
    let ring=''
    for(let i=0;i<53;i++) ring+=path('M0 -43v-6',i<weeks?red:line,3,`transform="translate(337 105) rotate(${(i*360/53).toFixed(2)})"`)
    save('stats',428,188,'Public GitHub activity',panel(428,188)+text(24,33,'GitHub Stats',18,ink,600)+rows+ring+
      text(337,106,weeks,26,ink,700,'text-anchor="middle"')+text(337,123,'active weeks',11,muted,500,'text-anchor="middle"'))
    let offset=24
    let bar=''
    parts.forEach(([name,size],i)=>{
      const width = 314*size/total
      const c = colors[name] || ['#c97460','#568aca','#9072b8','#d1a255','#479986','#a89d90'][i]
      bar+=`<rect x="${offset.toFixed(3)}" y="54" width="${width.toFixed(3)}" height="9" fill="${c}"/>`
      offset+=width
      const x = 29+(i%2)*165, y=91+Math.floor(i/2)*30
      bar+=dot(x,y,5,c)+text(x+12,y+5,name,13)+text(x+134,y+5,(size/total*100).toFixed(1)+'%',13,ink,600,'text-anchor="end"')
    })
    save('languages',362,188,'Languages by bytes in featured projects',panel(362,188)+text(24,33,'Top Languages',18,ink,600)+bar)
  }
  return files
}
