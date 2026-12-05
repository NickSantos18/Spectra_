// Dados do vídeo 2: linha do tempo (da narração), legenda e momentos das capturas.
import tempos from "../../public/plataforma/tempos.json";
import marcasJson from "../../public/captures/plataforma/marcas.json";
import { criarDados } from "./criar-dados";

export type { CenaLinha, Fala, FraseLegenda, Palavra } from "./criar-dados";

export const { LINHA, VOZ, MARCAS, cena, momentoDaPalavra, LEGENDA, volumeTrilha } = criarDados(tempos, marcasJson);
