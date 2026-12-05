// Dados do vídeo 1 na versão narrada (o laudo): linha do tempo, legenda e momentos das capturas.
import tempos from "../../public/laudo/tempos.json";
import marcasJson from "../../public/captures/laudo/marcas.json";
import { criarDados } from "../plataforma/criar-dados";

export const { LINHA, VOZ, MARCAS, cena, momentoDaPalavra, LEGENDA, volumeTrilha } = criarDados(tempos, marcasJson);

/** Quadro em que termina a parte do laudo quando ele abre o vídeo completo (sem o fecho). */
export const FIM_SEM_FECHO = LINHA.cenas.find((c) => c.id === "fecho")!.inicioQuadro;
