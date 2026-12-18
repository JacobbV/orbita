import { useMemo } from 'react'
import { PADRAO_ALUNO } from '../arte/avatar'
import { desenhoDoItem, retangulosDoItem } from '../arte/mochila'
import type { ItemDaMochila } from '../lib/mochila'
import { Avatar } from './Avatar'

/** A peça sozinha, sem o boneco (o fundo aparece com o boneco de exemplo). */
export function DesenhoDoItem({ item, tamanho = 56 }: { item: ItemDaMochila; tamanho?: number }) {
  const desenho = useMemo(() => (item.camada === 'fundo' ? null : desenhoDoItem(item.id)), [item])
  if (item.camada === 'fundo') {
    return <Avatar escolhas={{ ...PADRAO_ALUNO, fundo: item.id }} tamanho={tamanho} rotulo="" comFundo />
  }
  if (!desenho) return null
  const lado = Math.max(desenho.largura, desenho.altura)
  const dx = (lado - desenho.largura) / 2
  const dy = (lado - desenho.altura) / 2
  return (
    <svg
      aria-hidden="true"
      viewBox={`${-dx} ${-dy} ${lado} ${lado}`}
      width={tamanho}
      height={tamanho}
      shapeRendering="crispEdges"
      dangerouslySetInnerHTML={{ __html: retangulosDoItem(desenho) }}
    />
  )
}
