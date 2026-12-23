export const files = ['about', 'experience', 'projects', 'skills', 'education', 'contact'] as const

export type FileId = (typeof files)[number]
export type Page = FileId | 'index'
type Section = {
    name: string
    hint: string
    ratio: number
}

export const info: Record<FileId, Section> = {
    about: { name: 'About me', hint: 'Profile and résumé', ratio: 0.794 },
    experience: { name: 'Experience', hint: 'Roles and client work', ratio: 1.43 },
    projects: { name: 'Projects', hint: 'Selected work', ratio: 1.24 },
    skills: { name: 'Skills', hint: 'Tools and languages', ratio: 0.946 },
    education: { name: 'Education', hint: 'Sakarya and Ankara', ratio: 1.51 },
    contact: { name: 'Contact', hint: 'Email and profiles', ratio: 1.57 }
}

export const email = 'abdulrazakarmnazi@gmail.com'
export const socials = [
    ['GitHub', 'https://github.com/XII-A'],
    ['LinkedIn', 'https://www.linkedin.com/in/dev-abdulrazak-armanazi/'],
    ['Instagram', 'https://www.instagram.com/ar_dev_404/'],
    ['X', 'https://x.com/Chrono_Mania']
] as const

type Entry = {
    title: string
    subtitle: string
    paragraphs: string[]
    preview?: { src: string; alt: string; width: number; height: number }
    links?: [string, string][]
}

export const work: Entry[] = [
    {
        title: 'Molham Team',
        subtitle: 'Full-stack developer · Jul 2024 – present',
        paragraphs: [
            'I lead development of a multi-tenant ERP platform for procurement, fleet management, cash advances and beneficiary cases. I automated supplier checks, saving about 10 minutes per purchase request.',
            'I built a visual editor for approval chains and connected ChatGPT and Claude to live records through MCP. The servers check permissions on each request and keep an audit log.',
            'I also built the survey designer and its offline mobile app, mentored interns and completed over 100 code reviews.'
        ]
    },
    {
        title: 'Riwaq Buildings',
        preview: { src: '/art/riwaq.webp', alt: 'A completed Riwaq rooftop installation', width: 968, height: 508 },
        subtitle: 'Freelance web developer · Nov – Dec 2026',
        paragraphs: [
            'I built an Arabic and English site for a waterproofing and flooring contractor in Aleppo. Visitors can compare services, watch project videos and get in touch with the team.'
        ],
        links: [['Visit Riwaq', 'https://riwaqbuildings.com/']]
    },
    {
        title: 'Spotlight NGO & Bazerni',
        subtitle: 'Freelance full-stack developer · Apr 2024 – Mar 2025',
        paragraphs: [
            'At Spotlight, I built a multilingual publishing platform with Next.js and Strapi. A custom Markdown parser lets editors embed video in an article without touching the code.',
            'At Bazerni, I improved mobile listings and put property filters in the URL so someone could share a search without losing the criteria.'
        ],
        links: [['Visit Spotlight', 'https://www.spotlight-ngo.com/en/home']]
    },
    {
        title: 'Toptalla',
        subtitle: 'Front-end developer · Jul 2023 – Apr 2024',
        paragraphs: [
            'I built the marketplace interface for salons with Ionic and Material UI. I also connected Meta’s API so teams could publish portfolios and see how posts performed in one place.',
            'I added a referral flow for salons to invite other businesses to the platform.'
        ]
    }
]

export const projects: Entry[] = [
    {
        title: 'Gitorian',
        preview: {
            src: '/art/gitorian.webp',
            alt: 'The Gitorian weekly view with a breakdown of work by repository',
            width: 1160,
            height: 852
        },
        subtitle: 'Desktop journal · Oct – Dec 2026',
        paragraphs: [
            'Gitorian turns a week of Git activity into a searchable journal. I built it to bring commits, GitHub pull requests, GitLab merge requests and code reviews together on one device. You can also publish entries to Notion.'
        ],
        links: [
            ['View Gitorian', 'https://gitorian.netlify.app/'],
            ['Source code', 'https://github.com/XII-A/gitorian']
        ]
    },
    {
        title: 'Offline surveys',
        subtitle: 'Mobile and web · Molham Team',
        paragraphs: [
            'Teams build a form in the browser, add scoring rules and decide which questions to skip. In the field, the Expo app saves answers in SQLite. When the signal returns, sync picks up where it stopped.',
            'Each account has its own data on the device. Background jobs turn the responses into Excel exports.'
        ]
    },
    {
        title: 'Procurement & AI',
        subtitle: 'Platform engineering · Molham Team',
        paragraphs: [
            'I built workflows that extract information from documents, compare bids and translate between Arabic and English. Zod validates the model output before the next step can use it.',
            'I also built the MCP servers that let people work with support records, tasks, approvals and exports from ChatGPT and Claude.'
        ]
    },
    {
        title: 'This portfolio',
        subtitle: 'Interactive web · React, Three.js and Blender',
        paragraphs: [
            'The desk and office are Blender models. One camera keeps them aligned with the paper documents. Each item on the board is also a button you can reach with a keyboard or screen reader.'
        ]
    },
    {
        title: 'Framer template study',
        subtitle: 'Front end · Dec 2024',
        paragraphs: ['I rebuilt a Framer design from scratch with Astro, React and TypeScript.'],
        links: [['View the site', 'https://framer-template-rebuild.vercel.app/']]
    },
    {
        title: 'Fitness tracker',
        links: [
            ['Mobile app source', 'https://github.com/XII-A/Fitness-App'],
            ['Backend source', 'https://github.com/XII-A/Fitness-App-Backend']
        ],
        subtitle: 'Mobile and web · Apr – May 2024',
        paragraphs: [
            'I built an Expo app for logging workouts and tracking progress, with a Next.js dashboard for managing courses, classes and trainers.'
        ]
    },
    {
        title: 'Predicting rent in Türkiye',
        links: [['View the model', 'https://github.com/XII-A/Turkey-Rent-Prices-Model']],
        subtitle: 'Machine learning · 2023',
        paragraphs: [
            'I cleaned EmlakJet rental listings, removed outliers and scaled the features before training a neural network. Its mean squared error was 0.22, compared with 0.24 for linear regression and 0.36 for random forest.'
        ]
    }
]

export const tools = [
    ['Languages', 'TypeScript, JavaScript, Python, C/C++, HTML and CSS'],
    [
        'Web & mobile',
        'React, React Native, Expo, Next.js, Vite, TanStack Router and Query, Zustand, Tailwind CSS, shadcn/ui, React Hook Form, Zod and i18next'
    ],
    ['Servers & data', 'Node.js, Express, tRPC, Drizzle, Kysely, PostgreSQL, SQLite, Redis, BullMQ and Better Auth'],
    [
        'AI integrations',
        'Model Context Protocol (MCP), OpenAI, Claude, Gemini, structured outputs and multi-model workflows'
    ],
    ['Shipping & monitoring', 'Docker, Nx, Terraform and Sentry']
] as const

export function isFile(value: unknown): value is FileId {
    return files.some((file) => file === value)
}

export function currentPage(): Page | null {
    const hash = window.location.hash.slice(1)
    if (hash === 'index' || isFile(hash)) return hash
    return null
}
