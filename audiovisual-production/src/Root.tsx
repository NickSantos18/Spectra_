import React from "react";
import { Composition } from "remotion";
import { Spectra } from "./compositions/Spectra";
import { ALTURA, DURACAO_SEGUNDOS, FPS, LARGURA } from "./config.mjs";
import { Reel } from "./reels/Reel";
import { Avatar } from "./reels/Avatar";
import { Card, POSTS_FEED } from "./reels/Card";
import { REELS, linhaDoTempo } from "./reels/dados";
import { Plataforma } from "./plataforma/Plataforma";
import { LINHA as LINHA_PLATAFORMA } from "./plataforma/dados";
import { Laudo } from "./laudo/Laudo";
import { LINHA as LINHA_LAUDO } from "./laudo/dados";
import { Completo, DURACAO_COMPLETO } from "./compositions/Completo";

export const Raiz: React.FC = () => (
  <>
    <Composition
      id="Spectra"
      component={Spectra}
      durationInFrames={DURACAO_SEGUNDOS * FPS}
      fps={FPS}
      width={LARGURA}
      height={ALTURA}
    />
    {/* Vídeo 2: tudo o que vem depois do laudo (ver PROJECT-plataforma.md). */}
    <Composition
      id="Plataforma"
      component={Plataforma}
      durationInFrames={LINHA_PLATAFORMA.total}
      fps={FPS}
      width={LARGURA}
      height={ALTURA}
    />
    {/* Vídeo 1 ajustado: narração, legenda e capturas do site atual (ver PROJECT-laudo.md). */}
    <Composition id="Laudo" component={Laudo} durationInFrames={LINHA_LAUDO.total} fps={FPS} width={LARGURA} height={ALTURA} />
    {/* Os dois vídeos emendados: o laudo e, em seguida, a plataforma. */}
    <Composition id="Completo" component={Completo} durationInFrames={DURACAO_COMPLETO} fps={FPS} width={LARGURA} height={ALTURA} />
    {/* Avatar do assistente no site (frontend/static/mascote-spec*.png). */}
    <Composition id="mascote-avatar" component={Avatar} defaultProps={{ falando: false }} durationInFrames={1} fps={FPS} width={512} height={512} />
    <Composition id="mascote-avatar-falando" component={Avatar} defaultProps={{ falando: true }} durationInFrames={1} fps={FPS} width={512} height={512} />
    {/* Artes das publicações do feed (reels/posts-feed.json). */}
    {POSTS_FEED.map((post, i) => (
      <Composition key={post.id} id={post.id} component={Card} defaultProps={{ post, numero: i + 1 }}
        durationInFrames={1} fps={FPS} width={1080} height={1350} />
    ))}
    {/* Reels verticais de cibersegurança para o blog (ver reels/roteiros.json). */}
    {REELS.map((dados) => (
      <Composition
        key={dados.roteiro.id}
        id={dados.roteiro.id}
        component={Reel}
        defaultProps={{ dados }}
        durationInFrames={linhaDoTempo(dados, FPS).total}
        fps={FPS}
        width={1080}
        height={1920}
      />
    ))}
  </>
);
