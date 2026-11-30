const js = require('@eslint/js');
const tsPlugin = require('@typescript-eslint/eslint-plugin');

module.exports = [
	{
		ignores: ['node_modules/', 'public/', 'webpack.config.js', 'eslint.config.js']
	},
	js.configs.recommended,
	...tsPlugin.configs['flat/recommended'],
	{
		rules: {
			"indent": ["warn", "tab"],
			"no-console": ["warn"],
			"no-multiple-empty-lines": ["warn", { "max": 1 }]
		}
	}
];
