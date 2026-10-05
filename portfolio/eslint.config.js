import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import unusedImports from 'eslint-plugin-unused-imports'
import tseslint from 'typescript-eslint'
import { globalIgnores } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier'
import eslintPluginJsxA11y from 'eslint-plugin-jsx-a11y'

export default tseslint.config([
    globalIgnores(['dist', 'src/routeTree.gen.ts']),
    {
        files: ['**/*.{ts,tsx}'],
        extends: [
            js.configs.recommended,
            tseslint.configs.recommended,
            reactHooks.configs.flat.recommended,
            reactRefresh.configs.vite,
            eslintPluginJsxA11y.flatConfigs.recommended,
            eslintConfigPrettier
        ],
        plugins: {
            'unused-imports': unusedImports
        },
        rules: {
            'unused-imports/no-unused-imports': 'error'
        },
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser
        }
    },
    {
        files: ['src/routes/*.tsx'],
        rules: {
            'react-refresh/only-export-components': ['error', { allowExportNames: ['Route'] }]
        }
    }
])
