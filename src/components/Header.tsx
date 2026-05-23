'use client'

import { useEffect } from 'react'
import {
  useAccount,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from 'wagmi'
import { tokenABI, tokenAddress } from '@/app/contracts'
import { ConnectWallet } from '@/components/ConnectWallet'
import { formatTokenAmount } from '@/lib/format'

export function Header() {
  const { address, isConnected } = useAccount()

  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: tokenAddress,
    abi: tokenABI,
    functionName: 'balanceOf',
    args: address ? [address as `0x${string}`] : undefined,
    query: { enabled: !!address },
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

  // ===== Faucet: 무료 토큰 받기 =====
  const { writeContract, data: hash, isPending } = useWriteContract()
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  // 수령 성공 시 잔액 갱신
  useEffect(() => {
    if (isSuccess) refetchBalance()
  }, [isSuccess, refetchBalance])

  const handleFaucet = () => {
    writeContract({
      address: tokenAddress,
      abi: tokenABI,
      functionName: 'faucet',
    })
  }

  return (
    <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">NFT Marketplace</h1>
          <p className="text-sm text-zinc-500">Sepolia 테스트넷</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {isConnected && balance !== undefined && (
            <span className="text-sm text-zinc-600 dark:text-zinc-400">
              잔액:{' '}
              {formatTokenAmount(
                balance,
                decimals ?? 18,
                symbol ?? 'TOKEN',
              )}
            </span>
          )}
          {isConnected && (
            <button
              type="button"
              onClick={handleFaucet}
              disabled={isPending || isConfirming}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {isPending || isConfirming ? '받는 중…' : '토큰 받기'}
            </button>
          )}
          <ConnectWallet />
        </div>
      </div>
    </header>
  )
}