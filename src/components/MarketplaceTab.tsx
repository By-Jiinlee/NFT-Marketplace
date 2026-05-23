'use client'

import { useMemo } from 'react'
import { useReadContract, useReadContracts } from 'wagmi'
import {
  marketplaceABI,
  marketplaceAddress,
  nftABI,
  nftAddress,
  tokenABI,
  tokenAddress,
} from '@/app/contracts'
import { NftCard } from '@/components/NftCard'

// MyNFT에는 totalSupply가 없으므로 tokenId 0..MAX_SCAN-1 까지 직접 스캔한다.
const MAX_SCAN = 50

export function MarketplaceTab() {
  const { data: decimals } = useReadContract({
    address: tokenAddress,
    abi: tokenABI,
    functionName: 'decimals',
  })

  const { data: symbol } = useReadContract({
    address: tokenAddress,
    abi: tokenABI,
    functionName: 'symbol',
  })

  const candidateIds = useMemo(
    () => Array.from({ length: MAX_SCAN }, (_, i) => BigInt(i)),
    [],
  )

  const ownerContracts = useMemo(
    () =>
      candidateIds.map((id) => ({
        address: nftAddress,
        abi: nftABI,
        functionName: 'ownerOf' as const,
        args: [id] as const,
      })),
    [candidateIds],
  )

  const { data: owners } = useReadContracts({
    contracts: ownerContracts,
  })

  const existingIds = useMemo(() => {
    if (!owners) return []
    return candidateIds.filter((_, i) => owners[i]?.status === 'success')
  }, [owners, candidateIds])

  const listingContracts = useMemo(
    () =>
      existingIds.map((id) => ({
        address: marketplaceAddress,
        abi: marketplaceABI,
        functionName: 'getListing' as const,
        args: [id] as const,
      })),
    [existingIds],
  )

  const uriContracts = useMemo(
    () =>
      existingIds.map((id) => ({
        address: nftAddress,
        abi: nftABI,
        functionName: 'tokenURI' as const,
        args: [id] as const,
      })),
    [existingIds],
  )

  const { data: listings } = useReadContracts({
    contracts: listingContracts,
    query: { enabled: existingIds.length > 0 },
  })

  const { data: uris } = useReadContracts({
    contracts: uriContracts,
    query: { enabled: existingIds.length > 0 },
  })

  const listedItems = useMemo(() => {
    if (!listings) return []
    return existingIds
      .map((id, index) => {
        const result = listings[index]
        if (result?.status !== 'success') return null
        const [price, seller, isListed] = result.result
        if (!isListed) return null
        const uriResult = uris?.[index]
        const tokenUri =
          uriResult?.status === 'success' ? uriResult.result : undefined
        return { tokenId: id, price, seller, tokenUri }
      })
      .filter(Boolean) as {
      tokenId: bigint
      price: bigint
      seller: string
      tokenUri: string | undefined
    }[]
  }, [listings, existingIds, uris])

  const tokenDecimals = decimals ?? 18
  const tokenSymbol = symbol ?? 'TOKEN'

  if (!listedItems.length) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 p-12 text-center text-zinc-500 dark:border-zinc-700">
        현재 판매 중인 NFT가 없습니다.
      </p>
    )
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {listedItems.map((item) => (
        <NftCard
          key={item.tokenId.toString()}
          tokenId={item.tokenId}
          tokenUri={item.tokenUri}
          price={item.price}
          seller={item.seller}
          tokenDecimals={tokenDecimals}
          tokenSymbol={tokenSymbol}
          href={`/nft/${item.tokenId.toString()}?from=market`}
        />
      ))}
    </div>
  )
}