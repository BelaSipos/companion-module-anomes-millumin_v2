import { CompanionInputFieldNumber, CompanionInputFieldTextInput, InstanceBase } from '@companion-module/base'
import { OSCResponse } from './osc'

type EnforceDefault<T, U> = Omit<T, 'default'> & { default: U }

export interface Options {
	index: EnforceDefault<CompanionInputFieldNumber, number>
	name: EnforceDefault<CompanionInputFieldTextInput, string>
	layerName: EnforceDefault<CompanionInputFieldTextInput, string>
	time: EnforceDefault<CompanionInputFieldNumber, number>
	value: EnforceDefault<CompanionInputFieldNumber, number>
	normalizedValue: EnforceDefault<CompanionInputFieldNumber, number>
	oscPath: EnforceDefault<CompanionInputFieldTextInput, string>
	oscArgs: EnforceDefault<CompanionInputFieldTextInput, string>
}

export const options: Options = {
	index: {
		type: 'number',
		label: 'Index',
		id: 'index',
		default: 1,
		min: 1,
		max: 4096,
	},
	name: {
		type: 'textinput',
		label: 'Name',
		id: 'name',
		default: '',
	},
	layerName: {
		type: 'textinput',
		label: 'Layer Name',
		id: 'layerName',
		default: 'layer',
	},
	time: {
		type: 'number',
		label: 'Time (seconds)',
		id: 'time',
		default: 0,
		min: -65535,
		max: 65535,
	},
	value: {
		type: 'number',
		label: 'Value',
		id: 'value',
		default: 0,
		min: -65535,
		max: 65535,
	},
	normalizedValue: {
		type: 'number',
		label: 'Value (0.0 - 1.0)',
		id: 'normalizedValue',
		default: 1,
		min: 0,
		max: 1,
		step: 0.01,
	},
	oscPath: {
		type: 'textinput',
		label: 'OSC Path',
		id: 'oscPath',
		default: '/millumin/action/custom',
		tooltip: 'Enter the OSC path (e.g., /millumin/action/custom)',
	},
	oscArgs: {
		type: 'textinput',
		label: 'OSC Arguments',
		id: 'oscArgs',
		default: '',
		tooltip: 'Optional: Enter arguments as comma-separated values with type prefix (e.g., i:1,s:hello,f:0.5)',
	},
}

/**
 * Eltávolítja az ékezeteket és a speciális karaktereket, hogy a név
 * kompatibilis legyen a Companion változónevekkel és az OSC útvonalakkal.
 * Pl.: "Első Sáv" -> "Elso_Sav"
 */
export function sanitizeName(name: string): string {
	return name
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.trim()
		.replace(/[^a-zA-Z0-9_-]/g, '_')
}

export interface MediaLayer {
	elapsedTime: number
	duration: number
	mediaIndex: number
	isPlaying: boolean
}

export interface InstanceBaseExt<TConfig> extends InstanceBase<TConfig> {
	config: TConfig
	OSC: any

	currentColumnIndex: number
	currentColumnName: string | null
	previousColumnName: string | null
	nextColumnName: string | null
	mediaLayers: { [id: string]: MediaLayer }

	initVariables(): void
	updateVariablesValues(): void
	receiveOSCResponse(data: OSCResponse): void
}
