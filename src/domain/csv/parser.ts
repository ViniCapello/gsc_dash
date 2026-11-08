export function lerCsv(texto: string): { cabecalho: string[]; linhas: { numero: number; campos: string[] }[]; erros: string[] } {
  const s = texto.replace(/^\uFEFF/, ''), rows: { numero: number; campos: string[] }[] = [], erros: string[] = [];
  let campos: string[] = [], campo = '', estado: 'inicio' | 'texto' | 'aspas' | 'fim' = 'inicio', numero = 1, inicio = 1;
  const fechar = () => { campos.push(campo); if (campos.some(x => x !== '')) rows.push({ numero: inicio, campos }); campos = []; campo = ''; estado = 'inicio'; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (estado === 'aspas') {
      if (c === '"') { if (s[i + 1] === '"') { campo += '"'; i++; } else estado = 'fim'; }
      else { campo += c; if (c === '\n' || (c === '\r' && s[i + 1] !== '\n')) numero++; }
    } else if (c === ';') { campos.push(campo); campo = ''; estado = 'inicio'; }
    else if (c === '\r' || c === '\n') { if (c === '\r' && s[i + 1] === '\n') i++; fechar(); numero++; inicio = numero; }
    else if (c === '"' && estado === 'inicio') estado = 'aspas';
    else { if (c === '"' || estado === 'fim') erros.push(`Linha ${numero}: aspas inválidas`); campo += c; estado = 'texto'; }
  }
  if (estado === 'aspas') erros.push(`Linha ${inicio}: campo entre aspas não terminado`);
  if (campo || campos.length || estado !== 'inicio') fechar();
  return { cabecalho: rows.shift()?.campos ?? [], linhas: rows, erros };
}
export const escaparCsv = (s: string): string => /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
