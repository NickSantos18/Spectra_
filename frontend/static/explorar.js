/* Abas, conexões e jogos; pontuação e desbloqueios são conferidos pela API.
 *
 * Cada trilha de desafios é um tipo de jogo:
 *   marcar      Caça aos sinais     tocar nos trechos suspeitos da mensagem
 *   classificar Protege ou arrisca  arrastar cada carta para uma das pilhas
 *   ordem       Linha do tempo      arrastar os eventos para a ordem certa
 *   combinar    Ligue os pontos     ligar cada ameaça à sua defesa
 *   apontar     Raio-X do link      tocar, contra o relógio, na parte que manda
 * Tudo entra como texto (textContent): nada vindo da API vira HTML.
 */
window.SpectraExplorar = (() => {
  let api,no,executar,publicacoes,contatos,eu,avatar,aba='feed',versao=0;
  let limparJogo=()=>{};
  const el=id=>document.getElementById(id);
  const areas=['feed','publicar','conexoes','conversas','desafios'];
  const movimento=()=>!window.spectraMovimentoLigado||window.spectraMovimentoLigado();
  function icones(){if(window.lucide)window.lucide.createIcons();}
  async function mudar(){
    const solicitada=location.hash.slice(1);aba=areas.includes(solicitada)?solicitada:'feed';
    const atual=++versao;limparJogo();
    document.querySelectorAll('[data-explorar]').forEach(a=>{if(a.dataset.explorar===aba)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    const nav=el('explorar-nav'),ativa=nav.querySelector('[aria-current=page]');
    if(ativa)nav.scrollLeft=ativa.offsetLeft-nav.clientWidth/2+ativa.offsetWidth/2;
    el('publicacoes').hidden=!['feed','publicar'].includes(aba);
    el('form-publicacao').hidden=aba!=='publicar';el('lista-publicacoes').hidden=aba!=='feed';
    el('chat').hidden=aba!=='conversas';el('explorar-conexoes').hidden=aba!=='conexoes';el('explorar-desafios').hidden=aba!=='desafios';
    el('aviso').textContent='';
    if(aba==='feed')await publicacoes();
    if(aba==='conversas')await contatos();
    if(aba==='conexoes')await conexoes(atual);
    if(aba==='desafios'){el('desafio-partida').hidden=true;el('desafios-catalogo').hidden=false;await carregarCatalogo(atual);}
  }
  function iconeConversa(){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const caminho=document.createElementNS('http://www.w3.org/2000/svg','path');caminho.setAttribute('d','M7.9 20A9 9 0 1 0 4 16.1L2 22Z');svg.append(caminho);return svg;
  }
  let graficoAlcance=null;
  function desenharAlcance(d){
    for(const k of ['seguidores','seguindo','curtidas'])el('alcance-'+k).textContent=String(d[k]);
    const total=d.por_dia.reduce((s,x)=>s+x.curtidas,0);
    el('g-alcance').setAttribute('aria-label',`Últimos 30 dias: ${d.seguidores} seguidores hoje e ${total} curtidas recebidas no período.`);
    const desenhar=()=>{
      if(!window.Chart)return;
      const cor=n=>getComputedStyle(document.documentElement).getPropertyValue('--'+n).trim();
      const fonte={family:'"JetBrains Mono", ui-monospace, monospace',size:10};
      const eixo={beginAtZero:true,border:{display:false},grid:{color:cor('linha'),drawTicks:false},ticks:{color:cor('texto-3'),font:fonte,precision:0,maxTicksLimit:5}};
      graficoAlcance?.destroy();
      graficoAlcance=new Chart(el('g-alcance'),{data:{labels:d.por_dia.map(x=>{const[,m,dd]=x.dia.split('-');return dd+'/'+m;}),datasets:[
        {type:'line',label:'Seguidores',data:d.por_dia.map(x=>x.seguidores),borderColor:cor('primaria-clara'),backgroundColor:cor('primaria-clara'),borderWidth:2,pointRadius:0,pointHitRadius:10,stepped:true},
        {type:'bar',label:'Curtidas recebidas',data:d.por_dia.map(x=>x.curtidas),backgroundColor:`rgb(${cor('perigo-rgb')} / .55)`}]},
        options:{maintainAspectRatio:false,animation:movimento()?undefined:false,interaction:{mode:'index',intersect:false},
          scales:{x:{grid:{display:false},border:{display:false},ticks:{color:cor('texto-3'),font:fonte,maxRotation:0,autoSkip:true,maxTicksLimit:8}},y:eixo},plugins:{legend:{display:false}}}});
    };
    if(window.Chart)desenhar();else window.addEventListener('load',desenhar,{once:true});
  }
  async function conexoes(atual){
    const [resultados,alcance]=await Promise.all([Promise.all(['seguindo','seguidores'].map(t=>api('/api/conexoes/'+t))),api('/api/alcance')]);
    if(atual!==versao)return;
    desenharAlcance(alcance);
    ['seguindo','seguidores'].forEach((tipo,i)=>{
      const lista=resultados[i],destino=el('lista-'+tipo);destino.replaceChildren();el('total-'+tipo).textContent='('+lista.length+')';
      if(!lista.length)destino.append(no('p',tipo==='seguindo'?'Você ainda não segue ninguém. Conheça os autores no Feed.':'Seus seguidores aparecerão aqui.'));
      for(const u of lista){const linha=no('div',undefined,'conexao-item');
        const a=no('a',undefined,'autoria');a.href='/painel/perfil?usuario='+encodeURIComponent(u.id);
        const textos=no('span',undefined,'autoria-texto');textos.append(no('strong',u.nome,'autoria-nome'));
        a.append(avatar(u.nome,u.foto,'avatar autoria-avatar'),textos);linha.append(a);
        const seguir=no('button',u.seguindo?'Deixar de seguir':'Seguir de volta');seguir.type='button';
        seguir.onclick=executar(async()=>{seguir.disabled=true;try{await api(`/api/usuarios/${u.id}/seguir`,u.seguindo?'DELETE':'POST');await conexoes(versao);}finally{seguir.disabled=false;}});
        const conversar=no('a',undefined,'conexao-conversar');conversar.href='#conversas';conversar.dataset.conversar=u.id;
        conversar.setAttribute('aria-label','Conversar com '+u.nome);conversar.title='Conversar com '+u.nome;conversar.append(iconeConversa());
        linha.append(seguir,conversar);destino.append(linha);
      }
    });
  }

  /* ════════════════════════════════════════════════════ desafios */

  async function carregarCatalogo(atual=versao){
    // Os cards antigos ficam travados até a lista nova chegar: um clique rápido
    // em "Continuar" não pode abrir a fase de antes (o servidor demora a responder).
    const antigos=[...el('desafios-catalogo').querySelectorAll('.desafio-jogar')];antigos.forEach(b=>{b.disabled=true;});
    let dados;try{dados=await api('/api/desafios');}catch(e){antigos.forEach(b=>{b.disabled=false;});throw e;}
    if(atual!==versao)return;
    const destino=el('desafios-catalogo');destino.replaceChildren();
    const pontos=dados.reduce((s,j)=>s+j.pontos,0),fases=dados.reduce((s,j)=>s+j.concluidas,0),total=dados.reduce((s,j)=>s+j.total_fases,0);
    el('desafios-resumo').textContent=`${fases} de ${total} fases concluídas · ${pontos} pontos · Progresso salvo na sua conta`;
    for(const j of dados){
      const card=no('article',undefined,'social-card desafio-card cor-'+j.cor);
      const topo=no('div',undefined,'desafio-card-topo');
      const icone=no('i');icone.dataset.lucide=j.icone;icone.setAttribute('aria-hidden','true');
      topo.append(icone,no('span',j.tipo,'desafio-tipo'));
      const passos=no('div',undefined,'desafio-passos');passos.setAttribute('aria-label',`${j.concluidas} de ${j.total_fases} fases concluídas`);
      for(let i=1;i<=j.total_fases;i++){const p=no('span',undefined,'desafio-passo'+(i<=j.concluidas?' feito':''));passos.append(p);}
      card.append(topo,no('h3',j.nome),no('p',j.descricao),passos,no('p',`${j.concluidas}/${j.total_fases} fases · ${j.pontos} pontos`,'post-meta'));
      const botao=no('button',j.concluidas===j.total_fases?'Jogar novamente':j.concluidas?'Continuar':'Começar','desafio-jogar');botao.type='button';
      botao.onclick=executar(()=>abrirFase(j.id,j.proxima>j.total_fases?1:j.proxima));card.append(botao);destino.append(card);
    }icones();
  }

  function confete(alvo){
    if(!movimento())return;
    const caixa=no('div',undefined,'confete');caixa.setAttribute('aria-hidden','true');
    const cores=['#118E94','#3FB6BB','#5B9986','#FFFC0E','#E7EEF0']; // primária, primária-clara, secundária, terciária e texto
    for(let i=0;i<26;i++){const p=no('span');p.style.setProperty('--x',(Math.random()*2-1).toFixed(2));p.style.setProperty('--y',(Math.random()*-1-0.4).toFixed(2));
      p.style.setProperty('--r',Math.round(Math.random()*720-360)+'deg');p.style.background=cores[i%cores.length];p.style.animationDelay=(Math.random()*.12).toFixed(2)+'s';caixa.append(p);}
    alvo.append(caixa);setTimeout(()=>caixa.remove(),1400);
  }
  function tremer(alvo){if(!movimento())return;alvo.classList.remove('tremendo');void alvo.offsetWidth;alvo.classList.add('tremendo');}

  // ── Caça aos sinais: tocar nos trechos suspeitos ─────────────────────────
  function jogoMarcar(d,area,conferir){
    const nomes={sms:'Mensagens · agora',email:'Caixa de entrada',whatsapp:'WhatsApp · agora'};
    const tela=no('div',undefined,'jogo-mensagem canal-'+d.canal);
    const topo=no('div',undefined,'jogo-mensagem-topo');
    topo.append(no('span',nomes[d.canal]||'Mensagem','jogo-canal'),no('strong',d.remetente,'jogo-remetente'));
    const corpo=no('div',undefined,'jogo-mensagem-corpo');
    const marcados=new Set();
    const contador=no('p','Toque nos trechos suspeitos. Nenhum marcado ainda.','jogo-contador');
    const botao=no('button','Conferir sinais','jogo-conferir');botao.type='button';botao.disabled=true;
    for(const it of d.itens){
      const b=no('button',it.texto,'trecho');b.type='button';b.setAttribute('aria-pressed','false');
      b.onclick=()=>{const ligar=!marcados.has(it.id);if(ligar)marcados.add(it.id);else marcados.delete(it.id);b.setAttribute('aria-pressed',String(ligar));
        contador.textContent=marcados.size?`${marcados.size} trecho(s) marcado(s) como suspeito(s).`:'Toque nos trechos suspeitos. Nenhum marcado ainda.';botao.disabled=!marcados.size;};
      corpo.append(b,document.createTextNode(' '));
    }
    tela.append(topo,corpo);
    botao.onclick=executar(async()=>{const r=await conferir({itens:[...marcados]});if(!r.acertou)tremer(tela);else{tela.classList.add('resolvido');corpo.querySelectorAll('button').forEach(b=>b.disabled=true);botao.hidden=true;}});
    area.append(tela,contador,botao);
  }

  // ── Protege ou arrisca: cartas para duas pilhas ─────────────────────────
  function jogoClassificar(d,area,conferir){
    const nome={};for(const c of d.categorias)nome[c.id]=c.nome;
    let restantes=d.itens.slice();const mapa={};
    const mesa=no('div',undefined,'jogo-mesa');
    const pilhas={};
    const colunaPilha=(id,lado)=>{const col=no('div',undefined,'jogo-pilha pilha-'+id+' lado-'+lado);col.append(no('strong',nome[id],'jogo-pilha-titulo'));const lista=no('ul',undefined,'jogo-pilha-lista');col.append(lista);pilhas[id]=lista;return col;};
    const centro=no('div',undefined,'jogo-centro');
    mesa.append(colunaPilha('arrisca','esquerda'),centro,colunaPilha('protege','direita'));
    const botao=no('button','Conferir pilhas','jogo-conferir');botao.type='button';botao.disabled=true;
    function mandar(id,cat,origem){
      const it=restantes.find(x=>x.id===id);if(!it)return;
      restantes=restantes.filter(x=>x.id!==id);mapa[id]=cat;
      const chip=no('li');const voltar=no('button',it.texto,'jogo-chip');voltar.type='button';voltar.title='Devolver esta carta';
      voltar.onclick=()=>{delete mapa[id];restantes.unshift(it);chip.remove();desenharCarta();};
      chip.append(voltar);pilhas[cat].append(chip);
      if(origem&&movimento()){chip.animate([{opacity:0,transform:`translateX(${cat==='protege'?'-':''}40px)`},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});}
      desenharCarta();
    }
    function desenharCarta(){
      centro.replaceChildren();botao.disabled=restantes.length>0;
      if(!restantes.length){centro.append(no('p','Tudo nas pilhas! Confira ou toque numa carta para devolvê-la.','jogo-centro-fim'));return;}
      const it=restantes[0];
      const carta=no('div',undefined,'jogo-carta');carta.tabIndex=0;carta.setAttribute('role','group');
      carta.setAttribute('aria-label',`Carta: ${it.texto}. Seta para a esquerda: ${nome.arrisca}. Seta para a direita: ${nome.protege}.`);
      carta.append(no('span',`${d.itens.length-restantes.length+1} de ${d.itens.length}`,'jogo-carta-conta'),no('p',it.texto,'jogo-carta-texto'));
      const botoes=no('div',undefined,'jogo-carta-botoes');
      const esq=no('button','← '+nome.arrisca,'jogo-arrisca');esq.type='button';
      const dir=no('button',nome.protege+' →','jogo-protege');dir.type='button';
      esq.onclick=()=>voar(carta,'arrisca',it.id);dir.onclick=()=>voar(carta,'protege',it.id);
      botoes.append(esq,dir);centro.append(carta,botoes);
      carta.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();voar(carta,'arrisca',it.id);}if(e.key==='ArrowRight'){e.preventDefault();voar(carta,'protege',it.id);}});
      // Arrastar com mouse ou dedo: soltou longe do centro, a carta vai para a pilha.
      let inicio=null,dx=0;
      carta.addEventListener('pointerdown',e=>{inicio=e.clientX;dx=0;carta.setPointerCapture(e.pointerId);carta.classList.add('arrastando');});
      carta.addEventListener('pointermove',e=>{if(inicio===null)return;dx=e.clientX-inicio;carta.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`;
        carta.dataset.tendencia=dx<-40?'arrisca':dx>40?'protege':'';});
      const soltar=()=>{if(inicio===null)return;inicio=null;carta.classList.remove('arrastando');
        if(Math.abs(dx)>90)voar(carta,dx<0?'arrisca':'protege',it.id);else{carta.style.transform='';carta.dataset.tendencia='';}};
      carta.addEventListener('pointerup',soltar);carta.addEventListener('pointercancel',soltar);
      carta.focus({preventScroll:true});
    }
    function voar(carta,cat,id){
      if(movimento()&&carta.animate){const ida=cat==='protege'?1:-1;
        carta.animate([{transform:carta.style.transform||'none',opacity:1},{transform:`translateX(${ida*320}px) rotate(${ida*22}deg)`,opacity:0}],{duration:240,easing:'ease-in'}).finished.then(()=>mandar(id,cat,true));}
      else mandar(id,cat,false);
    }
    botao.onclick=executar(async()=>{const r=await conferir({mapa:{...mapa}});if(!r.acertou)tremer(mesa);else{mesa.classList.add('resolvido');mesa.querySelectorAll('button').forEach(b=>b.disabled=true);botao.hidden=true;}});
    area.append(no('p','Arraste a carta para um lado, use os botões ou as setas do teclado.','jogo-instrucao'),mesa,botao);
    desenharCarta();
  }

  // ── Linha do tempo: arrastar para ordenar ───────────────────────────────
  function jogoOrdem(d,area,conferir){
    let itens=d.itens.slice();
    const lista=no('ol',undefined,'jogo-linha');
    const botao=no('button','Conferir a ordem','jogo-conferir');botao.type='button';
    function montar(foco){
      lista.replaceChildren();
      itens.forEach((it,i)=>{
        const li=no('li',undefined,'jogo-evento');li.dataset.id=it.id;
        const alca=no('span','⠿','jogo-alca');alca.setAttribute('aria-hidden','true');
        li.append(alca,no('span',String(i+1).padStart(2,'0'),'jogo-evento-n'),no('span',it.texto,'jogo-evento-texto'));
        const mover=no('span',undefined,'jogo-evento-mover');
        for(const [rotulo,passo,seta] of [['Subir',-1,'↑'],['Descer',1,'↓']]){const b=no('button',seta);b.type='button';b.disabled=i+passo<0||i+passo>=itens.length;b.setAttribute('aria-label',rotulo+': '+it.texto);
          b.onclick=()=>{const j=i+passo;[itens[i],itens[j]]=[itens[j],itens[i]];montar({id:it.id,passo});};mover.append(b);}
        li.append(mover);lista.append(li);
        alca.addEventListener('pointerdown',e=>arrastar(e,li));
      });
      if(foco){const li=lista.querySelector(`[data-id="${CSS.escape(foco.id)}"]`);const b=li?.querySelectorAll('button')[foco.passo===-1?0:1];if(b&&!b.disabled)b.focus();else li?.querySelector('button:not(:disabled)')?.focus();}
    }
    function arrastar(e,li){
      e.preventDefault();li.setPointerCapture(e.pointerId);li.classList.add('arrastando');
      // Passou do meio de um vizinho, troca de lugar (quantas vezes for
      // preciso) e o cartão segue o cursor a partir da nova posição.
      const mover=ev=>{
        const y=ev.clientY;li.style.transform='';
        for(let mudou=true;mudou;){
          mudou=false;
          const antes=li.previousElementSibling,depois=li.nextElementSibling;
          if(antes){const r=antes.getBoundingClientRect();if(y<r.top+r.height/2){lista.insertBefore(li,antes);mudou=true;continue;}}
          if(depois){const r=depois.getBoundingClientRect();if(y>r.top+r.height/2){lista.insertBefore(depois,li);mudou=true;}}
        }
        const r=li.getBoundingClientRect();li.style.transform=`translateY(${y-(r.top+r.height/2)}px)`;
      };
      const fim=()=>{li.removeEventListener('pointermove',mover);li.classList.remove('arrastando');li.style.transform='';
        const ordemNova=[...lista.children].map(x=>x.dataset.id);itens=ordemNova.map(id=>itens.find(x=>x.id===id));montar();};
      li.addEventListener('pointermove',mover);li.addEventListener('pointerup',fim,{once:true});li.addEventListener('pointercancel',fim,{once:true});
    }
    montar();
    botao.onclick=executar(async()=>{const r=await conferir({itens:itens.map(i=>i.id)});if(!r.acertou)tremer(lista);else{lista.classList.add('resolvido');lista.querySelectorAll('button').forEach(b=>b.disabled=true);botao.hidden=true;}});
    area.append(no('p','Arraste pela alça ⠿ ou use as setas para colocar os eventos em ordem, do primeiro ao último.','jogo-instrucao'),lista,botao);
  }

  // ── Ligue os pontos: ameaça → defesa ────────────────────────────────────
  function jogoCombinar(d,area,conferir){
    const pares={};let escolhido=null;
    const CORES=['#3FB6BB','#FFFC0E','#5B9986','#F3E6A5']; // só tons da paleta principal
    const quadro=no('div',undefined,'jogo-ligar');
    const esquerda=no('div',undefined,'jogo-ligar-coluna'),direita=no('div',undefined,'jogo-ligar-coluna');
    esquerda.append(no('strong','Ameaça','jogo-ligar-titulo'));direita.append(no('strong','Defesa','jogo-ligar-titulo'));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','jogo-ligar-linhas');svg.setAttribute('aria-hidden','true');
    quadro.append(svg,esquerda,direita);
    const botoesItem={},botoesAlvo={};
    const botao=no('button','Conferir ligações','jogo-conferir');botao.type='button';botao.disabled=true;
    function atualizar(){
      const ordem=Object.keys(pares);
      for(const [id,b] of Object.entries(botoesItem)){const k=ordem.indexOf(id);b.style.setProperty('--cor-par',k>=0?CORES[k%CORES.length]:'');b.dataset.ligado=String(k>=0);b.setAttribute('aria-pressed',String(escolhido===id));}
      const alvoUsado={};ordem.forEach((id,k)=>{alvoUsado[pares[id]]=k;});
      for(const [id,b] of Object.entries(botoesAlvo)){const k=alvoUsado[id];b.style.setProperty('--cor-par',k!==undefined?CORES[k%CORES.length]:'');b.dataset.ligado=String(k!==undefined);}
      botao.disabled=ordem.length!==d.itens.length;desenhar();
    }
    function desenhar(){
      while(svg.firstChild)svg.firstChild.remove();
      const base=quadro.getBoundingClientRect();svg.setAttribute('viewBox',`0 0 ${base.width} ${base.height}`);
      Object.keys(pares).forEach((id,k)=>{const a=botoesItem[id].getBoundingClientRect(),b=botoesAlvo[pares[id]].getBoundingClientRect();
        const x1=a.right-base.left,y1=a.top+a.height/2-base.top,x2=b.left-base.left,y2=b.top+b.height/2-base.top;
        const linha=document.createElementNS('http://www.w3.org/2000/svg','path');const meio=(x1+x2)/2;
        linha.setAttribute('d',`M${x1} ${y1} C ${meio} ${y1}, ${meio} ${y2}, ${x2} ${y2}`);linha.setAttribute('stroke',CORES[k%CORES.length]);svg.append(linha);});
    }
    for(const it of d.itens){const b=no('button',it.texto,'jogo-no jogo-no-item');b.type='button';botoesItem[it.id]=b;
      b.onclick=()=>{if(pares[it.id]){delete pares[it.id];escolhido=it.id;}else escolhido=escolhido===it.id?null:it.id;atualizar();};esquerda.append(b);}
    for(const al of d.alvos){const b=no('button',al.texto,'jogo-no jogo-no-alvo');b.type='button';botoesAlvo[al.id]=b;
      b.onclick=()=>{if(!escolhido){const dono=Object.keys(pares).find(k=>pares[k]===al.id);if(dono){delete pares[dono];escolhido=dono;atualizar();}return;}
        for(const k of Object.keys(pares))if(pares[k]===al.id)delete pares[k];pares[escolhido]=al.id;escolhido=null;atualizar();};direita.append(b);}
    const observador=new ResizeObserver(()=>desenhar());observador.observe(quadro);
    const antigo=limparJogo;limparJogo=()=>{observador.disconnect();antigo();};
    botao.onclick=executar(async()=>{const r=await conferir({mapa:{...pares}});if(!r.acertou)tremer(quadro);else{quadro.classList.add('resolvido');quadro.querySelectorAll('button').forEach(b=>b.disabled=true);botao.hidden=true;}});
    area.append(no('p','Toque numa ameaça e depois na defesa certa. Toque de novo numa ameaça ligada para desfazer.','jogo-instrucao'),quadro,botao);
    requestAnimationFrame(atualizar);
  }

  // ── Raio-X do link: contra o relógio ────────────────────────────────────
  function jogoApontar(d,area,conferir){
    const barra=no('div',undefined,'jogo-url');
    const cadeado=no('span','🔒','jogo-url-cadeado');cadeado.setAttribute('aria-hidden','true');barra.append(cadeado);
    const partes=[];
    for(const it of d.itens){const b=no('button',it.texto,'jogo-url-parte');b.type='button';partes.push(b);b.onclick=executar(()=>escolher(it.id,b));barra.append(b);}
    const relogio=no('div',undefined,'jogo-relogio');const trilho=no('span',undefined,'jogo-relogio-barra');const resto=no('span','','jogo-relogio-texto');
    relogio.append(trilho,resto);
    const esgotado=no('div',undefined,'jogo-esgotado');esgotado.hidden=true;
    const denovo=no('button','Tentar de novo','jogo-conferir');denovo.type='button';esgotado.append(no('strong','⏰ Tempo esgotado!'),no('p','Leia o endereço com calma: o nome do site termina antes da primeira barra.'),denovo);
    let quadro=0,fimEm=0,ativo=false;
    function tique(){if(!ativo)return;const faltam=Math.max(0,fimEm-performance.now());
      trilho.style.transform=`scaleX(${faltam/(d.tempo*1000)})`;resto.textContent=Math.ceil(faltam/1000)+' s';relogio.dataset.urgente=String(faltam<5000);
      if(faltam<=0){ativo=false;partes.forEach(p=>p.disabled=true);esgotado.hidden=false;tremer(barra);return;}
      quadro=requestAnimationFrame(tique);}
    function comecar(){esgotado.hidden=true;partes.forEach(p=>{p.disabled=false;p.removeAttribute('aria-pressed');});fimEm=performance.now()+d.tempo*1000;ativo=true;cancelAnimationFrame(quadro);quadro=requestAnimationFrame(tique);}
    denovo.onclick=comecar;
    async function escolher(id,b){if(!ativo)return;ativo=false;cancelAnimationFrame(quadro);b.setAttribute('aria-pressed','true');partes.forEach(p=>p.disabled=true);
      let r;
      try{r=await conferir({itens:[id]});}catch(e){comecar();throw e;}
      if(r.acertou){barra.classList.add('resolvido');b.classList.add('certa');}
      else{tremer(barra);setTimeout(comecar,900);}}
    const antigo=limparJogo;limparJogo=()=>{ativo=false;cancelAnimationFrame(quadro);antigo();};
    area.append(no('p',`Você tem ${d.tempo} segundos. Toque na parte do endereço que define quem é o dono do site.`,'jogo-instrucao'),relogio,barra,esgotado);
    comecar();
  }

  const JOGOS_UI={marcar:jogoMarcar,classificar:jogoClassificar,ordem:jogoOrdem,combinar:jogoCombinar,apontar:jogoApontar};

  async function abrirFase(id,fase){
    const dados=await api(`/api/desafios/${id}/fases/${fase}`);
    if(aba!=='desafios')return;
    limparJogo();limparJogo=()=>{};
    const destino=el('desafio-partida');destino.hidden=false;destino.replaceChildren();el('desafios-catalogo').hidden=true;
    destino.className='social-card desafio-partida modo-'+dados.modo;
    const topo=no('div',undefined,'desafio-partida-topo');
    const voltar=no('button','← Voltar às trilhas','desafio-voltar');voltar.type='button';
    voltar.onclick=executar(async()=>{limparJogo();destino.hidden=true;el('desafios-catalogo').hidden=false;await carregarCatalogo();});
    const progresso=no('div',undefined,'desafio-passos');
    for(let i=1;i<=dados.total_fases;i++)progresso.append(no('span',undefined,'desafio-passo'+(i<fase?' feito':i===fase?' atual':'')));
    topo.append(voltar,no('span',dados.tipo,'desafio-tipo'),progresso);
    const titulo=no('h3',dados.titulo);titulo.id='desafio-titulo';titulo.tabIndex=-1;
    const area=no('div',undefined,'jogo-area');
    const feedback=no('div',undefined,'desafio-feedback');feedback.setAttribute('role','status');
    destino.append(topo,no('p',`${dados.jogo} · fase ${fase} de ${dados.total_fases}`,'post-meta'),titulo,no('p',dados.contexto,'desafio-contexto'),area,feedback);
    const conferir=async(payload)=>{
      const r=await api(`/api/desafios/${id}/fases/${fase}/responder`,'POST',payload);
      feedback.replaceChildren();feedback.dataset.acertou=String(r.acertou);
      feedback.append(no('strong',r.acertou?`Acertou! +${r.pontos_fase} pontos`:'Ainda não…'),no('p',r.feedback));
      if(r.acertou){confete(destino);
        const proximo=no('button',fase<dados.total_fases?'Próxima fase →':'Trilha concluída! Ver progresso','desafio-proximo');proximo.type='button';
        proximo.onclick=executar(async()=>{if(fase<dados.total_fases)await abrirFase(id,fase+1);else{limparJogo();destino.hidden=true;el('desafios-catalogo').hidden=false;await carregarCatalogo();}});
        feedback.append(proximo);proximo.focus({preventScroll:true});}
      return r;
    };
    (JOGOS_UI[dados.modo]||jogoMarcar)(dados,area,conferir);
    titulo.focus({preventScroll:true});destino.scrollIntoView({block:'start',behavior:movimento()?'smooth':'auto'});
  }
  async function iniciar(contexto){
    ({api,no,executar,publicacoes,contatos,eu,avatar}=contexto);el('explorar-nav').hidden=false;
    window.addEventListener('hashchange',executar(mudar));await mudar();
  }
  return {iniciar,abaAtual:()=>aba};
})();
