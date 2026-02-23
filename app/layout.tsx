import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Omni Guard - AI Moderation',
    description: 'Real-time image moderation powered by OpenAI',
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="ko">
            <body>{children}</body>
        </html>
    )
}
