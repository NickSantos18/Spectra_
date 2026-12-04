/* Dados de usuários são inseridos apenas como texto, nunca como HTML. */
(() => {
  const el = id => document.getElementById(id);
  const pagina = location.pathname.split('/').pop();
  const perfilVisitado=pagina==='perfil'?new URLSearchParams(location.search).get('usuario'):null;
  let eu, contato = null, contatoAtual = null, assinatura = '', editando = false, foto = '', carregando = false, buscaVersao = 0;
  let fotoOriginal=null,fotoPadrao='';
  let arquivosMidia=[],previewsMidia=[],uploadsMidia=new Map();
  const titulos = {perfil:'Perfil',chat:'Conversas',explorar:'Explorar',blog:'Blog',forum:'Fórum de cibersegurança'};
  function aviso(texto, erro=false){el('aviso').textContent=texto;el('aviso').dataset.erro=erro;}
  function no(tag,texto,classe){const n=document.createElement(tag);if(texto!==undefined)n.textContent=texto;if(classe)n.className=classe;return n;}
  async function api(url,method='GET',dados){
    const r=await fetch(url,{method,headers:dados?{'Content-Type':'application/json'}:{},body:dados?JSON.stringify(dados):undefined});
    let d;try{d=await r.json();}catch{throw Error('O servidor não respondeu. Tente novamente.');}
    if(!r.ok)throw Error(typeof d.erro==='string'?d.erro:typeof d.detail==='string'?d.detail:'Confira os campos e tente novamente.');
    return d;
  }
  const executar = fn => async evento => {if(evento)evento.preventDefault();try{await fn(evento);}catch(e){aviso(e.message,true);}};
  function horario(data){return new Date(data).toLocaleString('pt-BR');}
  function linkPerfil(id,nome){const a=no('a',nome);a.href='/painel/perfil?usuario='+encodeURIComponent(id);return a;}
  // Cabeçalho de autoria: avatar, nome e bio na mesma linha, como numa rede social.
  // Sem foto, cai na inicial do nome; sem bio, a linha some em vez de ficar vazia.
  // Avatar: a foto da pessoa ou a inicial numa cor própria (estável pelo nome).
  function matiz(nome){let h=0;for(const ch of (nome||'?'))h=(h*31+ch.codePointAt(0))>>>0;return h%360;}
  function avatar(nome,foto,classe='avatar'){
    const av=no('span',undefined,classe);av.setAttribute('aria-hidden','true');
    if(foto){const img=no('img');img.src=foto;img.alt='';img.loading='lazy';av.append(img);}
    else{av.textContent=(nome||'?').trim().slice(0,1).toUpperCase();av.dataset.inicial='';av.dataset.tom=String(matiz(nome)%3);}
    return av;
  }
  function autoria(id,nome,foto,bio,quando){
    const a=no('a',undefined,'autoria');
    a.href='/painel/perfil?usuario='+encodeURIComponent(id);
    const av=avatar(nome,foto,'avatar autoria-avatar');
    const txt=no('span',undefined,'autoria-texto');
    txt.append(no('strong',nome,'autoria-nome'));
    if(bio)txt.append(no('span',bio,'autoria-bio'));
    if(quando)txt.append(no('span',quando,'autoria-quando'));
    a.append(av,txt);
    return a;
  }
  function estadoSeguir(id,seguindo){document.querySelectorAll('[data-seguir]').forEach(b=>{if(b.dataset.seguir===id){b.textContent=seguindo?'Seguindo':'Seguir';b.setAttribute('aria-pressed',String(seguindo));}});}
  function preview(){const ver=foto||fotoPadrao;el('foto-preview').hidden=!ver;el('foto-inicial').hidden=!!ver;el('foto-preview').src=ver;el('ajustar-foto').hidden=el('remover-foto').hidden=!foto;el('foto-inicial').textContent=el('nome').value.trim().slice(0,1).toUpperCase();window.dispatchEvent(new Event('spectra:perfil-pronto'));}
  async function iniciar(){
    eu=await (window.spectraCarregarPerfil?window.spectraCarregarPerfil():api('/api/perfil'));
    document.title=`${titulos[pagina]} · Spectra`;el('titulo').textContent=titulos[pagina];
    if(pagina==='explorar'){
      el('compor-titulo').textContent='Compartilhar com a comunidade';
      await window.SpectraExplorar.iniciar({api,no,executar,publicacoes,contatos,eu,avatar});return;
    }
    if(pagina==='perfil'){
      if(perfilVisitado){await mostrarMembro();return;}
      el('email-estado').textContent=eu.email_verificado?'E-mail confirmado.':'Seu e-mail ainda não foi confirmado.';
      el('confirmar-email').hidden=eu.email_verificado||!eu.email_disponivel;
      el('confirmar-email').onclick=executar(async()=>{el('confirmar-email').disabled=true;try{const r=await api('/api/auth/verificar-email','POST');aviso(r.mensagem);}finally{el('confirmar-email').disabled=false;}});
      el('conectar-google').hidden=eu.tem_google||!eu.google_disponivel;
      el('form-senha').onsubmit=executar(async()=>{
        const nova=el('senha-nova').value;
        if(nova!==el('senha-repetir').value)throw Error('A nova senha e a repetição não conferem.');
        const r=await api('/api/auth/senha','POST',{senha_atual:el('senha-atual').value,nova_senha:nova});
        el('form-senha').reset();aviso(r.mensagem);
      });
      el('form-excluir').onsubmit=executar(async()=>{
        if(!confirm('Excluir a conta apaga todos os seus dados e não pode ser desfeito. Continuar?'))return;
        const r=await api('/api/auth/excluir-conta','POST',{senha:el('excluir-senha').value});
        aviso(r.mensagem);setTimeout(()=>location.assign('/inicio'),1500);
      });
      el('google-estado').textContent=eu.tem_google?'Sua conta Google está conectada.':eu.google_disponivel?'Para conectar, use a mesma conta de e-mail do perfil. É necessário ter entrado há menos de dez minutos.':'Login com Google aguardando configuração do serviço.';
      el('perfil').hidden=false;foto=eu.foto;fotoPadrao=eu.foto_padrao||'';fotoOriginal=foto||null;el('nome').value=eu.nome;el('bio').value=eu.bio;el('email').textContent=eu.email;el('identificador').textContent=eu.id;el('ip').textContent=eu.ip;el('criado').textContent=horario(eu.criado_em);preview();
      el('publicacoes').hidden=false;el('perfil-postagens').hidden=false;el('perfil-postagens').textContent='Minhas publicações';await publicacoes();
    }else if(pagina==='chat'){el('chat').hidden=false;await contatos();}
    else{
      el('publicacoes').hidden=false;
      el('form-publicacao').hidden=pagina==='blog'&&!eu.pode_publicar;el('blog-info').hidden=pagina!=='blog'||eu.pode_publicar;el('compor-titulo').textContent=pagina==='blog'?'Escrever artigo':'Compartilhar com a comunidade';await publicacoes();
    }
  }
  async function mostrarMembro(){
    const membro=await api('/api/usuarios/'+encodeURIComponent(perfilVisitado)+'/perfil');
    el('titulo').textContent='Perfil de '+membro.nome;document.title=membro.nome+' · Spectra';
    el('perfil-membro').hidden=false;el('membro-nome').textContent=membro.nome;
    el('membro-bio').textContent=membro.bio||'Este membro ainda não adicionou uma biografia.';
    el('membro-total').textContent=membro.total_publicacoes+' publicação(ões)';
    el('membro-foto').hidden=!membro.foto;el('membro-inicial').hidden=!!membro.foto;
    el('membro-foto').src=membro.foto;el('membro-inicial').textContent=membro.nome.charAt(0).toUpperCase();
    el('voltar-explorar').hidden=membro.id===eu.id;
    const seguir=el('membro-seguir');seguir.hidden=membro.id===eu.id;
    el('membro-editar').hidden=membro.id!==eu.id;seguir.dataset.seguir=membro.id;estadoSeguir(membro.id,!!membro.seguindo);
    seguir.onclick=executar(async()=>{seguir.disabled=true;try{const d=await api('/api/usuarios/'+membro.id+'/seguir',seguir.getAttribute('aria-pressed')==='true'?'DELETE':'POST');estadoSeguir(membro.id,d.seguindo);}finally{seguir.disabled=false;}});
    el('publicacoes').hidden=false;el('perfil-postagens').hidden=false;await publicacoes();
  }
  el('nome').addEventListener('input',preview);
  el('alterar-foto').onclick=()=>el('foto').click();
  el('tirar-foto').onclick=executar(async()=>{
    const arquivo=await window.SpectraCamera.capturar({frente:true});if(!arquivo)return;
    const ajustada=await window.SpectraFoto.abrir(arquivo);
    if(ajustada){foto=ajustada;fotoOriginal=arquivo;preview();aviso('Foto tirada e ajustada. Clique em Salvar perfil para guardar.');}
  });
  el('foto').addEventListener('change',executar(async()=>{
    const arquivo=el('foto').files[0];if(!arquivo)return;
    try {
      const ajustada=await window.SpectraFoto.abrir(arquivo);
      if(ajustada){foto=ajustada;fotoOriginal=arquivo;preview();aviso('Foto ajustada. Clique em Salvar perfil para guardar a alteração.');}
    }finally{el('foto').value='';}
  }));
  el('ajustar-foto').onclick=executar(async()=>{
    if(!fotoOriginal)return;
    const ajustada=await window.SpectraFoto.abrir(fotoOriginal);
    if(ajustada){foto=ajustada;preview();aviso('Foto ajustada. Clique em Salvar perfil para guardar a alteração.');}
  });
  el('remover-foto').onclick=()=>{foto='';fotoOriginal=null;el('foto').value='';preview();};
  el('form-perfil').addEventListener('submit',executar(async()=>{
    await api('/api/perfil','PUT',{nome:el('nome').value,bio:el('bio').value,foto});
    document.querySelectorAll('[data-conta-nome]').forEach(n=>n.textContent=el('nome').value.trim());
    document.querySelector('[data-perfil-acesso]')?.setAttribute('aria-label','Abrir perfil de '+el('nome').value.trim());
    document.querySelectorAll('[data-conta-inicial]').forEach(n=>{
      if(foto||fotoPadrao){const img=no('img');img.src=foto||fotoPadrao;img.alt='';img.className='conta-foto';n.replaceChildren(img);}
      else n.textContent=el('nome').value.trim().charAt(0).toUpperCase();
    });
    aviso('Perfil atualizado.');
  }));
  function quandoCurto(data){
    const d=new Date(data),hoje=new Date();
    if(d.toDateString()===hoje.toDateString())return d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    const ontem=new Date(hoje);ontem.setDate(hoje.getDate()-1);
    if(d.toDateString()===ontem.toDateString())return 'ontem';
    return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  }
  function rotuloDia(data){
    const d=new Date(data),hoje=new Date(),ontem=new Date();ontem.setDate(hoje.getDate()-1);
    if(d.toDateString()===hoje.toDateString())return 'Hoje';
    if(d.toDateString()===ontem.toDateString())return 'Ontem';
    return d.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'});
  }
  async function contatos(){
    const versao=++buscaVersao;const lista=await api('/api/comunidade/usuarios?busca='+encodeURIComponent(el('busca').value));if(versao!==buscaVersao)return;
    el('contatos').replaceChildren();
    if(!lista.length){const vazio=no('div',undefined,'contatos-vazio');vazio.append(no('strong','Ninguém por aqui ainda'),no('p','Siga alguém no Feed do Explorar e a conversa aparece aqui.'));el('contatos').append(vazio);}
    for(const u of lista){
      const b=no('button',undefined,'contato');b.type='button';b.dataset.id=u.id;b.setAttribute('aria-pressed',String(contato===u.id));
      const info=no('span',undefined,'contato-info');
      info.append(no('strong',u.nome,'contato-nome'));
      const previa=u.ultima?(u.ultima.minha?'Você: ':'')+u.ultima.texto:'Diga oi 👋';
      info.append(no('span',previa,'contato-previa'+(u.ultima?'':' convite')));
      b.append(avatar(u.nome,u.foto,'avatar avatar-medio'),info);
      if(u.ultima){const t=no('time',quandoCurto(u.ultima.criado_em),'contato-hora');t.dateTime=u.ultima.criado_em;b.append(t);}
      b.onclick=executar(()=>abrirConversa(u));
      el('contatos').append(b);
    }
  }
  async function abrirConversa(u){
    contato=u.id;contatoAtual=u;assinatura='';editando=false;
    document.querySelectorAll('.contato[data-id]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.id===contato)));
    const topo=el('conversa-topo');topo.replaceChildren();
    const quem=no('a',undefined,'conversa-quem');quem.href='/painel/perfil?usuario='+encodeURIComponent(u.id);
    const textos=no('span',undefined,'conversa-quem-texto');
    textos.append(no('strong',u.nome,'conversa-nome'),no('span',u.bio||'Membro da comunidade Spectra','conversa-bio'));
    quem.append(avatar(u.nome,u.foto,'avatar avatar-medio'),textos);
    const limpar=no('button','Limpar conversa','conversa-limpar');limpar.type='button';
    limpar.title='Apaga a conversa só para você';
    limpar.onclick=executar(async()=>{
      if(!confirm('Limpar esta conversa só para você? '+u.nome+' continua vendo as mensagens.'))return;
      await api('/api/chat/'+u.id,'DELETE');assinatura='';await mensagens(true);await contatos();aviso('Conversa limpa do seu lado.');
    });
    topo.append(quem,limpar);
    el('mensagem').disabled=false;el('enviar').disabled=false;el('emoji').disabled=false;
    el('mensagens').replaceChildren();
    await mensagens(true);el('mensagem').focus();
  }
  let atraso;el('busca').addEventListener('input',()=>{clearTimeout(atraso);atraso=setTimeout(executar(contatos),250);});
  function vazioConversa(){
    const caixa=no('div',undefined,'conversa-vazia');
    caixa.append(avatar(contatoAtual.nome,contatoAtual.foto,'avatar avatar-grande-chat'));
    caixa.append(no('strong','Comece a conversa com '+contatoAtual.nome.split(' ')[0]),no('p','Que tal trocar uma dica de segurança? Escolha uma ideia ou escreva a sua.'));
    const ideias=no('div',undefined,'conversa-ideias');
    for(const ideia of ['Oi! 👋 Tudo bem?','Viu o golpe novo do Pix? 😱','Me manda um link suspeito que eu passo no Spectra 🔎','Ativou a verificação em duas etapas? 🔐']){
      const b=no('button',ideia,'conversa-ideia');b.type='button';b.onclick=()=>{el('mensagem').value=ideia;el('mensagem').focus();};ideias.append(b);
    }
    caixa.append(ideias);return caixa;
  }
  function desenharMensagens(lista){
    const caixa=el('mensagens');caixa.replaceChildren();
    if(!lista.length){caixa.append(vazioConversa());return;}
    let diaAnterior='',anterior=null;
    lista.forEach((m,i)=>{
      const dia=new Date(m.criado_em).toDateString();
      if(dia!==diaAnterior){diaAnterior=dia;anterior=null;caixa.append(no('div',rotuloDia(m.criado_em),'conversa-dia'));}
      const minha=m.remetente===eu.id,proxima=lista[i+1];
      const juntoAntes=anterior&&anterior.remetente===m.remetente&&(new Date(m.criado_em)-new Date(anterior.criado_em))<5*60*1000;
      const juntoDepois=proxima&&proxima.remetente===m.remetente&&new Date(proxima.criado_em).toDateString()===dia&&(new Date(proxima.criado_em)-new Date(m.criado_em))<5*60*1000;
      const linha=no('div',undefined,'balao-linha'+(minha?' minha':''));
      const balao=no('div',undefined,'balao'+(minha?' minha':'')+(juntoAntes?' junto-antes':'')+(juntoDepois?' junto-depois':''));
      balao.dataset.mensagem=m.id;
      balao.append(no('p',m.texto,'balao-texto'));
      const rodape=no('span',undefined,'balao-rodape');
      const t=no('time',new Date(m.criado_em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));t.dateTime=m.criado_em;t.title=horario(m.criado_em);
      if(m.editada)rodape.append(no('span','editada','balao-editada'));
      rodape.append(t);balao.append(rodape);
      if(minha){
        const acoes=no('span',undefined,'balao-acoes');
        const editar=no('button','✎','balao-acao');editar.type='button';editar.setAttribute('aria-label','Editar mensagem');editar.title='Editar';
        editar.onclick=()=>editarMensagem(balao,m);
        const apagar=no('button','🗑','balao-acao');apagar.type='button';apagar.setAttribute('aria-label','Apagar mensagem');apagar.title='Apagar para os dois';
        apagar.onclick=executar(async()=>{if(!confirm('Apagar esta mensagem para você e para '+contatoAtual.nome.split(' ')[0]+'?'))return;
          await api('/api/chat/mensagens/'+m.id,'DELETE');assinatura='';await mensagens();await contatos();});
        acoes.append(editar,apagar);linha.append(acoes);
      }
      linha.append(balao);caixa.append(linha);anterior=m;
    });
  }
  function editarMensagem(balao,m){
    if(editando)return;editando=true;
    const texto=balao.querySelector('.balao-texto');const original=m.texto;
    const campo=no('textarea',undefined,'balao-edicao');campo.value=original;campo.maxLength=4000;campo.rows=Math.min(6,Math.max(2,original.split('\n').length));
    campo.setAttribute('aria-label','Editar mensagem');
    const botoes=no('span',undefined,'balao-edicao-botoes');
    const salvar=no('button','Salvar');salvar.type='button';const cancelar=no('button','Cancelar','secundario');cancelar.type='button';
    botoes.append(cancelar,salvar);texto.replaceWith(campo);balao.append(botoes);campo.focus();campo.setSelectionRange(campo.value.length,campo.value.length);
    const sair=async()=>{editando=false;assinatura='';await mensagens();};
    cancelar.onclick=executar(sair);
    salvar.onclick=executar(async()=>{const novo=campo.value.trim();if(!novo)throw Error('A mensagem não pode ficar vazia.');
      if(novo!==original)await api('/api/chat/mensagens/'+m.id,'PUT',{texto:novo});await sair();await contatos();});
    campo.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();cancelar.click();}if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();salvar.click();}});
  }
  async function mensagens(rolar=false){
    if(!contato||carregando||editando)return;carregando=true;const alvo=contato;
    try{const lista=await api(`/api/chat/${alvo}`);if(contato!==alvo)return;
      const nova=JSON.stringify(lista.map(m=>[m.id,m.texto,m.editada]));
      if(nova===assinatura)return;
      const caixa=el('mensagens');const noFim=caixa.scrollHeight-caixa.scrollTop-caixa.clientHeight<80;
      const chegou=assinatura&&lista.length&&lista[lista.length-1].remetente!==eu.id&&!assinatura.includes('['+lista[lista.length-1].id+',');
      assinatura=nova;desenharMensagens(lista);
      if(rolar||noFim)caixa.scrollTop=caixa.scrollHeight;
      if(chegou)contatos().catch(()=>{});
    }finally{carregando=false;}
  }
  el('form-mensagem').addEventListener('submit',executar(async()=>{if(!contato)return;const texto=el('mensagem').value.trim();if(!texto)return;
    el('enviar').disabled=true;try{await api('/api/chat/'+contato,'POST',{texto});el('mensagem').value='';assinatura='';await mensagens(true);contatos().catch(()=>{});}finally{el('enviar').disabled=false;el('mensagem').focus();}}));
  el('mensagem').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();el('form-mensagem').requestSubmit();}});
  // Emojis rápidos: dão o tom da conversa sem depender do teclado do sistema.
  const EMOJIS=['😀','😂','😍','👍','🙏','👏','🔥','😱','🤔','✅','🔐','🛡️','🔎','⚠️','💬','❤️'];
  el('emoji').addEventListener('click',()=>{
    const painel=el('emojis');
    if(!painel.childElementCount)for(const e of EMOJIS){const b=no('button',e,'emoji');b.type='button';b.setAttribute('aria-label','Inserir '+e);
      b.onclick=()=>{const c=el('mensagem'),i=c.selectionStart??c.value.length;c.value=c.value.slice(0,i)+e+c.value.slice(c.selectionEnd??i);c.focus();c.setSelectionRange(i+e.length,i+e.length);painel.hidden=true;};painel.append(b);}
    painel.hidden=!painel.hidden;el('emoji').setAttribute('aria-expanded',String(!painel.hidden));
  });
  document.addEventListener('click',e=>{const p=el('emojis');if(p&&!p.hidden&&!p.contains(e.target)&&e.target!==el('emoji')){p.hidden=true;el('emoji').setAttribute('aria-expanded','false');}});
  setInterval(()=>{if((pagina==='chat'||(pagina==='explorar'&&window.SpectraExplorar.abaAtual()==='conversas'))&&!document.hidden)executar(mensagens)();},3000);
  async function publicacoes(){
    const endereco=pagina==='perfil'?'/api/comunidade/explorar?autor='+encodeURIComponent(perfilVisitado||eu.id):'/api/comunidade/'+pagina;
    const lista=await api(endereco);el('lista-publicacoes').replaceChildren();
    if(!lista.length)el('lista-publicacoes').append(no('p',pagina==='perfil'?'Nenhuma publicação por aqui ainda.':pagina==='blog'?'Os primeiros artigos do Spectra aparecerão aqui.':'Ainda não há discussões. Comece a primeira!'));
    for(const p of lista){
      const card=no('article',undefined,'social-card');
      const cabecalho=no('div',undefined,'post-autor');
      cabecalho.append(autoria(p.autor,p.autor_nome,p.autor_foto,p.autor_bio,horario(p.criado_em)));
      const selos=no('div',undefined,'post-selos');
      if(p.autor_papel&&p.autor_papel!=='membro')selos.append(no('span','Admin','selo-admin'));
      selos.append(no('span',p.tipo==='blog'?'Blog':p.tipo==='aviso'?'Aviso':'Comunidade','post-tipo'));
      if(p.fixado){card.classList.add('fixado');selos.append(no('span','📌 Fixado','post-fixado'));}
      cabecalho.append(selos);
      if(p.autor!==eu.id){
        const seguir=no('button',p.seguindo?'Seguindo':'Seguir');seguir.type='button';seguir.dataset.seguir=p.autor;seguir.setAttribute('aria-pressed',String(!!p.seguindo));
        seguir.onclick=executar(async()=>{seguir.disabled=true;try{const d=await api(`/api/usuarios/${p.autor}/seguir`,seguir.getAttribute('aria-pressed')==='true'?'DELETE':'POST');estadoSeguir(p.autor,d.seguindo);aviso(d.seguindo?'Você está seguindo '+p.autor_nome+'. Essa pessoa já aparece nas suas conversas.':'Você deixou de seguir '+p.autor_nome+'.');}finally{seguir.disabled=false;}});cabecalho.append(seguir);
      }
      card.append(cabecalho,no('h2',p.titulo,'post-titulo'),no('div',p.texto,'post-corpo'));
      if(p.midias?.length){const galeria=no('div',undefined,'post-midias');
        for(const m of p.midias){const item=no(m.tipo==='video'?'video':'img');item.src=m.url;
          if(m.tipo==='video'){item.controls=true;item.preload='metadata';item.playsInline=true;}
          else{item.alt=p.titulo;item.loading='lazy';}
          galeria.append(item);
        }card.append(galeria);
      }
      const acoes=no('div',undefined,'post-acoes');
      const curtir=no('button',`♥ ${p.curtidas||0}`,'botao-curtir');curtir.type='button';curtir.dataset.curtir=p.id;curtir.setAttribute('aria-pressed',String(!!p.curtiu));curtir.setAttribute('aria-label',`Curtir: ${p.curtidas||0} curtida(s)`);
      curtir.onclick=executar(async()=>{curtir.disabled=true;try{const d=await api(`/api/publicacoes/${p.id}/curtida`,curtir.getAttribute('aria-pressed')==='true'?'DELETE':'POST');curtir.textContent=`♥ ${d.curtidas}`;curtir.setAttribute('aria-pressed',String(d.curtido));curtir.setAttribute('aria-label',`Curtir: ${d.curtidas} curtida(s)`);}finally{curtir.disabled=false;}});
      const abrir=no('button',`Comentários (${p.respostas})`);abrir.type='button';acoes.append(curtir,abrir);const area=no('div',undefined,'respostas');area.hidden=true;
      async function comentarios(){area.replaceChildren();const rs=await api(`/api/publicacoes/${p.id}/respostas`);if(!rs.length)area.append(no('p','Seja a primeira pessoa a comentar.'));for(const r of rs){const box=no('div',undefined,'resposta');box.append(autoria(r.autor,r.autor_nome,r.autor_foto,r.autor_bio,horario(r.criado_em)),no('p',r.texto));area.append(box);}const form=no('form',undefined,'social-form');const label=no('label','Seu comentário');const campo=no('textarea');campo.id='resposta-'+p.id;label.htmlFor=campo.id;campo.required=true;campo.maxLength=4000;campo.rows=3;const enviar=no('button','Comentar');form.append(label,campo,enviar);form.addEventListener('submit',executar(async()=>{enviar.disabled=true;try{await api(`/api/publicacoes/${p.id}/respostas`,'POST',{texto:campo.value});p.respostas++;abrir.textContent=`Comentários (${p.respostas})`;await comentarios();}finally{enviar.disabled=false;}}));area.append(form);}
      abrir.onclick=executar(async()=>{area.hidden=!area.hidden;abrir.setAttribute('aria-expanded',String(!area.hidden));if(!area.hidden)await comentarios();});abrir.setAttribute('aria-expanded','false');
      if(p.autor===eu.id||eu.admin){const excluir=no('button','Excluir publicação');excluir.type='button';excluir.onclick=executar(async()=>{if(!confirm('Excluir esta publicação e seus comentários?'))return;await api('/api/publicacoes/'+p.id,'DELETE');await publicacoes();});acoes.append(excluir);}
      card.append(acoes,area);el('lista-publicacoes').append(card);
    }
  }
  function mostrarMidias(){
    previewsMidia.forEach(url=>URL.revokeObjectURL(url));previewsMidia=[];el('midias-preview').replaceChildren();
    for(const arquivo of arquivosMidia){const url=URL.createObjectURL(arquivo);previewsMidia.push(url);const bloco=no('div',undefined,'midia-previa');const item=no(arquivo.type.startsWith('video/')?'video':'img');item.src=url;
      if(item.tagName==='VIDEO'){item.controls=true;item.preload='metadata';}else item.alt='Prévia de '+arquivo.name;
      const remover=no('button','Remover');remover.type='button';remover.setAttribute('aria-label','Remover '+arquivo.name);remover.onclick=()=>{arquivosMidia=arquivosMidia.filter(a=>a!==arquivo);mostrarMidias();};bloco.append(item,no('small',arquivo.name),remover);el('midias-preview').append(bloco);
    }
  }
  el('post-midias').addEventListener('change',executar(async()=>{
    const arquivos=[...el('post-midias').files];el('post-midias').value='';
    if(arquivosMidia.length+arquivos.length>4)throw Error('Selecione no máximo 4 arquivos por publicação.');
    for(const a of arquivos){if(!['image/png','image/jpeg','image/webp','video/mp4','video/webm'].includes(a.type))throw Error('Use foto PNG, JPEG ou WebP, ou vídeo MP4 ou WebM.');if(a.size>(a.type.startsWith('video/')?40:10)*1024*1024)throw Error('Limite por arquivo: fotos de 10 MB e vídeos de 40 MB.');}
    arquivosMidia.push(...arquivos);mostrarMidias();
  }));
  window.addEventListener('pagehide',()=>previewsMidia.forEach(url=>URL.revokeObjectURL(url)));
  el('post-camera').addEventListener('click',executar(async()=>{
    if(arquivosMidia.length>=4)throw Error('Selecione no máximo 4 arquivos por publicação.');
    const arquivo=await window.SpectraCamera.capturar({frente:false});if(!arquivo)return;
    arquivosMidia.push(arquivo);mostrarMidias();aviso('Foto adicionada à publicação.');
  }));
  el('form-publicacao').addEventListener('submit',executar(async()=>{
    const b=el('form-publicacao').querySelector('button[type="submit"]');b.disabled=true;
    const selecionados=arquivosMidia.slice();
    try{
      const midias=[];
      for(const [i,arquivo] of selecionados.entries()){
        b.textContent=`Enviando arquivo ${i+1}/${selecionados.length}…`;
        if(!uploadsMidia.has(arquivo)){
          const r=await fetch('/api/midias',{method:'POST',headers:{'Content-Type':arquivo.type},body:arquivo});const d=await r.json();if(!r.ok)throw Error(d.erro||d.detail||'Falha ao enviar arquivo.');uploadsMidia.set(arquivo,d.id);
        }midias.push(uploadsMidia.get(arquivo));
      }
      b.textContent='Publicando…';await api('/api/comunidade/'+(pagina==='explorar'?'forum':pagina),'POST',{titulo:el('post-titulo').value,texto:el('post-texto').value,midias});
      el('form-publicacao').reset();arquivosMidia=[];uploadsMidia.clear();mostrarMidias();aviso('Publicação criada.');
      if(pagina==='explorar'){location.hash='feed';}else await publicacoes();
    }finally{b.disabled=false;b.textContent='Publicar';}
  }));
  executar(iniciar)();
})();
