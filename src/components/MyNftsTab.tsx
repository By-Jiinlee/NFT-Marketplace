'use client'

import { useMemo } from 'react'
import { useAccount, useReadContract, useReadContracts } from 'wagmi'
import {
  marketplaceABI,
  marketplaceAddress,
  nftABI,
  nftAddress,
  tokenABI,
  tokenAddress,
} from '@/app/contracts'
import { NftCard } from '@/components/NftCard'

// MyNFT에는 totalSupply / tokenOfOwnerByIndex 가 없으므로
// tokenId 0..MAX_SCAN-1 까지 ownerOf로 직접 스캔한다.
const MAX_SCAN = 50

export function MyNftsTab() {
  const { address, isConnected } = useAccount()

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

  const ownedTokenIds = useMemo(() => {
    if (!owners || !address) return []
    return candidateIds.filter((_, i) => {
      const r = owners[i]
      return (
        r?.status === 'success' &&
        (r.result as string).toLowerCase() === address.toLowerCase()
      )
    })
  }, [owners, candidateIds, address])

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

  const { data: allListings } = useReadContracts({
    contracts: listingContracts,
    query: { enabled: existingIds.length > 0 },
  })

  const listedByMe = useMemo(() => {
    if (!allListings || !address) return [] as bigint[]
    return existingIds.filter((_, index) => {
      const result = allListings[index]
      if (result?.status !== 'success') return false
      const [, seller, isListed] = result.result
      return isListed && seller.toLowerCase() === address.toLowerCase()
    })
  }, [allListings, existingIds, address])

  const myTokenIds = useMemo(() => {
    const set = new Map<string, bigint>()
    for (const id of ownedTokenIds) set.set(id.toString(), id)
    for (const id of listedByMe) set.set(id.toString(), id)
    return [...set.values()].sort((a, b) => (a < b ? -1 : 1))
  }, [ownedTokenIds, listedByMe])

  const uriContracts = useMemo(
    () =>
      myTokenIds.map((tokenId) => ({
        address: nftAddress,
        abi: nftABI,
        functionName: 'tokenURI' as const,
        args: [tokenId] as const,
      })),
    [myTokenIds],
  )

  const listingDetailContracts = useMemo(
    () =>
      myTokenIds.map((tokenId) => ({
        address: marketplaceAddress,
        abi: marketplaceABI,
        functionName: 'getListing' as const,
        args: [tokenId] as const,
      })),
    [myTokenIds],
  )

  const { data: uris } = useReadContracts({
    contracts: uriContracts,
    query: { enabled: myTokenIds.length > 0 },
  })

  const { data: listingDetails } = useReadContracts({
    contracts: listingDetailContracts,
    query: { enabled: myTokenIds.length > 0 },
  })

  const tokenDecimals = decimals ?? 18
  const tokenSymbol = symbol ?? 'TOKEN'

  if (!isConnected) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 p-12 text-center text-zinc-500 dark:border-zinc-700">
        지갑을 연결하면 내 NFT를 볼 수 있습니다.
      </p>
    )
  }

  if (!myTokenIds.length) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 p-12 text-center text-zinc-500 dark:border-zinc-700">
        보유한 NFT가 없습니다. 민팅 탭에서 새 NFT를 만들어 보세요.
      </p>
    )
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {myTokenIds.map((tokenId, index) => {
        const uriResult = uris?.[index]
        const tokenUri =
          uriResult?.status === 'success' ? uriResult.result : undefined
        const listingResult = listingDetails?.[index]
        const isListed =
          listingResult?.status === 'success'
            ? listingResult.result[2]
            : false
        const price =
          listingResult?.status === 'success'
            ? listingResult.result[0]
            : undefined

        return (
          <NftCard
            key={tokenId.toString()}
            tokenId={tokenId}
            tokenUri={tokenUri}
            price={isListed ? price : undefined}
            tokenDecimals={tokenDecimals}
            tokenSymbol={tokenSymbol}
            href={`/nft/${tokenId.toString()}?from=my`}
          />
        )
      })}
    </div>
  )
}