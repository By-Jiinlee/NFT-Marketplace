'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  useAccount,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from 'wagmi'
import { parseUnits } from 'viem'
import {
  marketplaceABI,
  marketplaceAddress,
  nftABI,
  nftAddress,
  tokenABI,
  tokenAddress,
} from '@/app/contracts'
import { useNftMetadata } from '@/hooks/useNftMetadata'
import { formatTokenAmount, shortenAddress } from '@/lib/format'
import { Header } from '@/components/Header'
import { BuyNftButton } from '@/components/nft/BuyNftButton'
import { ListNftForm } from '@/components/nft/ListNftForm'
import { CancelListingButton } from '@/components/nft/CancelListingButton'

type NftDetailViewProps = {
  tokenId: bigint
  from?: string
}

export function NftDetailView({ tokenId, from }: NftDetailViewProps) {
  const router = useRouter()
  const { address, isConnected } = useAccount()

  const { data: tokenUri } = useReadContract({
    address: nftAddress,
    abi: nftABI,
    functionName: 'tokenURI',
    args: [tokenId],
  })

  const { data: owner, refetch: refetchOwner } = useReadContract({
    address: nftAddress,
    abi: nftABI,
    functionName: 'ownerOf',
    args: [tokenId],
  })

  const { data: listing, refetch: refetchListing } = useReadContract({
    address: marketplaceAddress,
    abi: marketplaceABI,
    functionName: 'getListing',
    args: [tokenId],
  })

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

  // ===== 창작자 로열티 정보 (MyNFT royaltyInfo) =====
  const { data: royalty } = useReadContract({
    address: nftAddress,
    abi: nftABI,
    functionName: 'royaltyInfo',
    args: [tokenId, listing?.[0] ?? BigInt(0)],
  })

  const { metadata, imageUrl, loading } = useNftMetadata(tokenUri)

  const tokenDecimals = decimals ?? 18
  const tokenSymbol = symbol ?? 'TOKEN'

  const isListed = listing?.[2] ?? false
  const listPrice = listing?.[0]
  const seller = listing?.[1]

  const isOwner =
    address && owner && owner.toLowerCase() === address.toLowerCase()

  const isSeller =
    address &&
    seller &&
    isListed &&
    seller.toLowerCase() === address.toLowerCase()

  const creator = royalty?.[0]
  const royaltyAmount = royalty?.[1]

  const backHref =
    from === 'my' ? '/?tab=my' : from === 'mint' ? '/?tab=mint' : '/?tab=market'

  const handleSuccess = () => {
    refetchListing()
    refetchOwner()
    router.refresh()
  }

  return (
    <div className="flex min-h-full flex-col">
      <Header />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <Link
          href={backHref}
          className="mb-6 inline-flex text-sm text-violet-600 hover:text-violet-500 dark:text-violet-400"
        >
          ← 목록으로
        </Link>

        <div className="grid gap-8 md:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800">
            {loading ? (
              <div className="flex aspect-square items-center justify-center text-zinc-500">
                로딩 중…
              </div>
            ) : imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={metadata?.name ?? `NFT #${tokenId}`}
                className="aspect-square w-full object-cover"
              />
            ) : (
              <div className="flex aspect-square items-center justify-center text-zinc-500">
                이미지 없음
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <h1 className="text-2xl font-bold">
                {metadata?.name ?? `NFT #${tokenId.toString()}`}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                Token ID: {tokenId.toString()}
              </p>
            </div>

            {metadata?.description && (
              <p className="text-zinc-600 dark:text-zinc-400">
                {metadata.description}
              </p>
            )}

            <dl className="space-y-2 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">소유자</dt>
                <dd className="font-mono">
                  {owner ? shortenAddress(owner, 6) : '—'}
                </dd>
              </div>
              {creator && (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">창작자</dt>
                  <dd className="font-mono">{shortenAddress(creator, 6)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">판매 상태</dt>
                <dd>{isListed ? '판매 중' : '미등록'}</dd>
              </div>
              {isListed && listPrice !== undefined && listPrice > BigInt(0) && (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">가격</dt>
                  <dd className="font-medium text-violet-600 dark:text-violet-400">
                    {formatTokenAmount(listPrice, tokenDecimals, tokenSymbol)}
                  </dd>
                </div>
              )}
              {isListed &&
                royaltyAmount !== undefined &&
                royaltyAmount > BigInt(0) && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">창작자 로열티</dt>
                    <dd className="text-zinc-600 dark:text-zinc-400">
                      {formatTokenAmount(
                        royaltyAmount,
                        tokenDecimals,
                        tokenSymbol,
                      )}
                    </dd>
                  </div>
                )}
              {isListed && seller && (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">판매자</dt>
                  <dd className="font-mono">{shortenAddress(seller, 6)}</dd>
                </div>
              )}
            </dl>

            <div className="mt-2 border-t border-zinc-200 pt-6 dark:border-zinc-800">
              {isListed && !isSeller && (
                <BuyNftButton
                  tokenId={tokenId}
                  price={listPrice!}
                  seller={seller!}
                  address={address}
                  isConnected={isConnected}
                  onSuccess={handleSuccess}
                />
              )}

              {isSeller && (
                <CancelListingButton
                  tokenId={tokenId}
                  onSuccess={handleSuccess}
                />
              )}

              {isOwner && !isListed && (
                <ListNftForm
                  tokenId={tokenId}
                  tokenDecimals={tokenDecimals}
                  address={address}
                  onSuccess={handleSuccess}
                />
              )}

              {isListed && !isSeller && !isConnected && (
                <p className="text-sm text-zinc-500">
                  지갑을 연결하면 구매할 수 있습니다.
                </p>
              )}
            </div>

            {/* ===== 오퍼(제안) 기능 ===== */}
            <OfferSection
              tokenId={tokenId}
              isOwner={!!isOwner}
              isConnected={isConnected}
              buyer={address}
              tokenDecimals={tokenDecimals}
              tokenSymbol={tokenSymbol}
              onSuccess={handleSuccess}
            />
          </div>
        </div>
      </main>
    </div>
  )
}

// ============================================================
// 오퍼 섹션: 구매 희망자는 가격 제안(makeOffer), 소유자는 수락(acceptOffer)
// ============================================================
function OfferSection({
  tokenId,
  isOwner,
  isConnected,
  buyer,
  tokenDecimals,
  tokenSymbol,
  onSuccess,
}: {
  tokenId: bigint
  isOwner: boolean
  isConnected: boolean
  buyer?: `0x${string}`
  tokenDecimals: number
  tokenSymbol: string
  onSuccess: () => void
}) {
  const [offerAmount, setOfferAmount] = useState('')
  const [acceptBuyer, setAcceptBuyer] = useState('')
  const [step, setStep] = useState<'idle' | 'approving' | 'offering'>('idle')

  const { writeContract, data: hash, isPending, error } = useWriteContract()
  const { isLoading: isConfirming, isSuccess } =
    useWaitForTransactionReceipt({ hash })

  // approve 완료 후 makeOffer 진행
  useEffect(() => {
    if (isSuccess && step === 'approving' && buyer) {
      const amount = parseUnits(offerAmount || '0', tokenDecimals)
      setStep('offering')
      writeContract({
        address: marketplaceAddress,
        abi: marketplaceABI,
        functionName: 'makeOffer',
        args: [tokenId, amount],
      })
    } else if (isSuccess && step === 'offering') {
      setStep('idle')
      setOfferAmount('')
      onSuccess()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess])

  // 1단계: 토큰 approve → 2단계: makeOffer
  const handleMakeOffer = () => {
    if (!buyer || !offerAmount) return
    const amount = parseUnits(offerAmount, tokenDecimals)
    setStep('approving')
    writeContract({
      address: tokenAddress,
      abi: tokenABI,
      functionName: 'approve',
      args: [marketplaceAddress, amount],
    })
  }

  // 소유자: 특정 구매자 오퍼 수락 (NFT는 사전에 approve/setApprovalForAll 필요)
  const handleAcceptOffer = () => {
    if (!acceptBuyer) return
    writeContract({
      address: marketplaceAddress,
      abi: marketplaceABI,
      functionName: 'acceptOffer',
      args: [tokenId, acceptBuyer as `0x${string}`],
    })
  }

  // 소유자: 마켓플레이스에 NFT 전송 권한 부여 (수락 전 1회 필요)
  const handleApproveNft = () => {
    writeContract({
      address: nftAddress,
      abi: nftABI,
      functionName: 'setApprovalForAll',
      args: [marketplaceAddress, true],
    })
  }

  if (!isConnected) return null

  const busy = isPending || isConfirming

  return (
    <div className="mt-2 space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="text-sm font-semibold">오퍼 (가격 제안)</h2>

      {/* 소유자가 아니면: 오퍼 제출 */}
      {!isOwner && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-500">
            이 NFT에 원하는 가격을 제안할 수 있습니다.
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              value={offerAmount}
              onChange={(e) => setOfferAmount(e.target.value)}
              placeholder={`가격 (${tokenSymbol})`}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
            />
            <button
              type="button"
              onClick={handleMakeOffer}
              disabled={busy || !offerAmount}
              className="whitespace-nowrap rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {step === 'approving'
                ? '승인 중…'
                : step === 'offering'
                  ? '제안 중…'
                  : '오퍼 보내기'}
            </button>
          </div>
        </div>
      )}

      {/* 소유자면: 받은 오퍼 수락 */}
      {isOwner && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-500">
            제안한 구매자의 주소를 입력해 오퍼를 수락합니다. 처음이면 먼저 NFT 전송을
            승인하세요.
          </p>
          <button
            type="button"
            onClick={handleApproveNft}
            disabled={busy}
            className="w-full rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-50"
          >
            ① 마켓플레이스에 NFT 전송 승인
          </button>
          <div className="flex gap-2">
            <input
              type="text"
              value={acceptBuyer}
              onChange={(e) => setAcceptBuyer(e.target.value)}
              placeholder="구매자 주소 (0x...)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono dark:border-zinc-600 dark:bg-zinc-800"
            />
            <button
              type="button"
              onClick={handleAcceptOffer}
              disabled={busy || !acceptBuyer}
              className="whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              ② 오퍼 수락
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-500">{error.message.slice(0, 150)}</p>
      )}
    </div>
  )
}