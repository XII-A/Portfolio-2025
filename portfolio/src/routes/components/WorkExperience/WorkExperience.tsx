import { useState } from 'react'
import SectionHeader from '../shared/SectionHeader'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../shared/ui/accordion'

// ExperienceBar Component
const ExperienceBar = ({
    id,
    company,
    role,
    dates,
    category,
    description,
    isExpanded
}: {
    id: string
    company: string
    role: string
    dates: string
    category: 'work' | 'project' | 'education'
    description: (
        | string
        | {
              type: string
              href: string
              linkLabel: string
              text: string
          }
    )[]
    isExpanded: boolean
}) => {
    const getCategoryColorValue = (cat: string) => {
        switch (cat) {
            case 'work':
                return 'var(--color-work-work)'
            case 'project':
                return 'var(--color-work-freelance)'
            case 'education':
                return 'var(--color-work-education)'
            default:
                return 'var(--color-primary-foreground)'
        }
    }

    return (
        <AccordionItem value={id} key={id} className="flex h-full w-full flex-col">
            <AccordionTrigger
                className={`flex flex-1 cursor-pointer items-center gap-4 rounded-none px-6 py-4 transition-all duration-300 ${
                    isExpanded ? 'text-white' : 'text-primary-foreground'
                }`}
                style={{
                    backgroundColor: isExpanded ? getCategoryColorValue(category) : 'transparent'
                }}
            >
                {/* Category Color Indicator */}
                <div
                    className="h-12 w-2"
                    style={{
                        backgroundColor: isExpanded ? 'white' : getCategoryColorValue(category)
                    }}
                />

                {/* Experience Info */}
                <div className="flex flex-1 flex-col items-start justify-between sm:flex-row sm:items-center">
                    <div>
                        <h3 className="font-sans text-base font-bold tracking-tight uppercase sm:text-lg">{company}</h3>
                        <p className="text-sm opacity-80">{role}</p>
                    </div>
                    <div className="text-right">
                        <span className="font-mono text-xs tracking-wider whitespace-nowrap uppercase sm:text-sm">
                            {dates}
                        </span>
                    </div>
                </div>
            </AccordionTrigger>
            <AccordionContent className="AccordionContent">
                <div className="px-6 py-4">
                    <ul className="text-primary-foreground list-inside list-disc space-y-2 text-xs leading-relaxed sm:text-sm">
                        {description.map((item, index) => (
                            <li key={index} className="list-item items-start">
                                {typeof item === 'string' ? (
                                    <span>{item}</span>
                                ) : (
                                    <>
                                        {item.type === 'link' ? (
                                            <span>
                                                {item.text}{' '}
                                                <a
                                                    href={item.href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-accent underline"
                                                >
                                                    {item.linkLabel}
                                                </a>
                                            </span>
                                        ) : (
                                            <span>{item.text}</span>
                                        )}
                                    </>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            </AccordionContent>
        </AccordionItem>
    )
}

const WorkExperience = () => {
    const [expandedExperience, setExpandedExperience] = useState<string | null>(null)

    const experiences = [
        {
            id: '1',
            company: 'Molham Team',
            role: 'Full Stack Developer',
            dates: 'July 2024 - Present',
            category: 'work' as const,
            description: [
                'Lead development of a multi-tenant ERP and procurement platform covering supplier approvals, fleets, cash advances and beneficiary cases.',
                'Built OAuth-secured MCP servers that connect ChatGPT and Claude to live ERP records, with permission checks and audit logging.',
                'Integrated OpenAI and Gemini for bid evaluation, document extraction and Arabic-English translation.',
                'Built a survey designer and an offline-first Expo app with SQLite storage and resumable sync.',
                'Automated supplier compliance checks, saving 10 minutes per purchase request.',
                'Onboarded interns and conducted over 100 code reviews.'
            ]
        },
        {
            id: '2',
            company: 'Toptalla',
            role: 'Front End Developer',
            dates: 'July 2023 - Apr 2024',
            category: 'work' as const,
            description: [
                "Integrated Meta's API into salons' portfolio system with automated content publishing and metrics viewing",
                'Established a referral system enabling salons to refer other businesses to the platform, boosting user acquisition',
                'Implemented the complete Marketplace front end UI, giving businesses a platform to showcase and sell their products'
            ]
        },
        {
            id: 'riwaq',
            company: 'Riwaq Buildings',
            role: 'Web Developer (Freelance Contract)',
            dates: 'Nov 2026 - Dec 2026',
            category: 'work' as const,
            description: [
                'Built an Arabic and English website for a waterproofing and flooring contractor in Aleppo. Visitors can explore services, watch project videos and contact the team.',
                { type: 'link', href: 'https://riwaqbuildings.com/', linkLabel: 'Riwaq Buildings', text: 'Visit' }
            ]
        },
        {
            id: 'freelance',
            company: 'Freelance',
            role: 'Full Stack Developer (Contract)',
            dates: 'Apr 2024 - Mar 2025',
            category: 'work' as const,
            description: [
                'Built a multilingual publishing platform for Spotlight NGO with Next.js and Strapi. A custom Markdown parser lets editors embed videos in articles.',
                {
                    type: 'link',
                    href: 'https://www.spotlight-ngo.com/en/home',
                    linkLabel: 'Spotlight NGO',
                    text: 'Visit'
                },
                'Improved the mobile listing flow for Bazerni and made property searches shareable by storing filters in the URL with Nuqs.'
            ]
        },
        {
            id: 'gitorian',
            company: 'Gitorian',
            role: 'Desktop Developer (Personal Project)',
            dates: 'Oct 2026 - Dec 2026',
            category: 'project' as const,
            description: [
                'Built a desktop journal that brings together Git commits, GitHub pull requests, GitLab merge requests and code reviews for a weekly retrospective.',
                'Developers can search entries saved on their device and optionally publish them to Notion.',
                { type: 'link', href: 'https://gitorian.netlify.app/', linkLabel: 'Gitorian', text: 'Visit' },
                {
                    type: 'link',
                    href: 'https://github.com/XII-A/gitorian',
                    linkLabel: 'GitHub',
                    text: 'View the source on'
                }
            ]
        },
        {
            id: '10',
            company: 'This Portfolio',
            role: 'Design Director / Front End Developer (Project)',
            dates: 'OCT 2025',
            category: 'project' as const,
            description: ['I think it turned out pretty great :)']
        },
        {
            id: '9',
            company: 'Framer Template',
            role: 'Front End Developer (Project)',
            dates: 'Dec 2024',
            category: 'project' as const,
            description: [
                'Worked on recreating a framer template from scratch using Astro, React, and Typescript',
                {
                    type: 'link',
                    href: 'https://framer-template-rebuild.vercel.app/',
                    linkLabel: 'framer-template',
                    text: 'You can view the live website here:'
                }
            ]
        },
        {
            id: '6',
            company: 'Fitness Tracker',
            role: 'Full Stack Developer (Project)',
            dates: 'Apr 2024 - May 2024',
            category: 'project' as const,
            description: [
                'Developed a fitness tracking app using React Native and Expo, allowing users to track their workouts, activities, and progress',
                'Built an Admin Dashboard using Next.js allowing users to manage and add courses, classes, and trainers'
            ]
        },
        {
            id: '7',
            company: 'House Rent Price Prediction',
            role: 'Machine Learning Project',
            dates: '2023',
            category: 'project' as const,
            description: [
                'Built a deep learning model to predict rental prices in Turkey using real estate data scraped from EmlakJet',
                'Improved data quality by removing outliers, scaling features, and applying feature engineering',
                'Achieved 0.22 MSE, outperforming Random Forest (0.36) and Linear Regression (0.24) models'
            ]
        },
        {
            id: 'sakarya',
            company: 'Sakarya University',
            role: 'MS in Software Engineering',
            dates: 'Feb 2026 - Present',
            category: 'education' as const,
            description: ['Expected graduation in June 2028.']
        },
        {
            id: '8',
            company: 'Ankara University',
            role: 'BSc in Computer Engineering',
            dates: 'Aug 2020 - July 2024',
            category: 'education' as const,
            description: [
                'Graduated with a CGPA of 3.92/4',
                'Focused on computer engineering fundamentals, software development, and system design',
                'Completed comprehensive coursework in programming, algorithms, data structures, and software engineering principles'
            ]
        }
    ]

    const handleExperienceClick = (id: string) => {
        setExpandedExperience(expandedExperience === id ? null : id)
    }

    return (
        <div
            id="projects"
            className="text-primary-foreground col-span-full grid grid-cols-6 grid-rows-[auto_1fr_auto] border-t"
        >
            {/* Work Experience Header */}
            <SectionHeader
                title="WORK"
                subtitle="& EXPERIENCE"
                legend={[
                    { label: 'Work', color: 'var(--color-work-work)' },
                    { label: 'Projects', color: 'var(--color-work-freelance)' },
                    { label: 'Education', color: 'var(--color-work-education)' }
                ]}
            />

            {/* Experience List Section - 6 cols, 3 rows */}
            <div className="col-span-full">
                <Accordion
                    type="single"
                    collapsible
                    value={expandedExperience ?? ''}
                    onValueChange={handleExperienceClick}
                >
                    {experiences.map((experience) => (
                        <ExperienceBar
                            id={experience.id}
                            company={experience.company}
                            role={experience.role}
                            dates={experience.dates}
                            category={experience.category}
                            description={experience.description}
                            isExpanded={expandedExperience === experience.id}
                            key={experience.id}
                        />
                    ))}
                </Accordion>
            </div>

            {/* Experience Summary Footer */}
            <div className="col-span-full row-span-1 grid grid-cols-4 border-t max-[400px]:*:px-1 max-[400px]:[&>div>div:last-child]:text-xs">
                <div className="border-primary-foreground flex flex-col justify-center border-r px-2 py-4 text-center sm:p-4">
                    <div className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-work-work)' }}>
                        {experiences.filter((experience) => experience.category === 'work').length}
                    </div>
                    <div className="text-sm sm:text-base">Total</div>
                </div>
                <div className="border-primary-foreground flex flex-col justify-center border-r px-2 py-4 text-center sm:p-4">
                    <div className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-work-freelance)' }}>
                        3+
                    </div>
                    <div className="text-sm sm:text-base">Years Exp</div>
                </div>
                <div className="border-primary-foreground flex flex-col justify-center border-r px-2 py-4 text-center sm:p-4">
                    <div className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-work-education)' }}>
                        5
                    </div>
                    <div className="text-sm sm:text-base">Companies</div>
                </div>
                <div className="flex flex-col justify-center px-2 py-4 text-center sm:p-4">
                    <div className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-accent)' }}>
                        {experiences.map((experience) => experience.description).flat().length}
                    </div>
                    <div className="text-sm sm:text-base">Highlights</div>
                </div>
            </div>
        </div>
    )
}

export default WorkExperience
