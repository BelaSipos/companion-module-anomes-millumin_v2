import {
	CompanionFeedbackDefinitions,
	CompanionFeedbackDefinition,
	DropdownChoice,
	combineRgb,
} from '@companion-module/base'
import { MilluminConfig } from './config'
import { InstanceBaseExt, options } from './utils'
import { graphics } from 'companion-module-utils'
import { OptionsBar } from 'companion-module-utils/dist/graphics'

export enum FeedbackId {
	PROGRESS_BAR = 'progressBar',
	COLUMN_ACTIVE_INDEX = 'columnActiveIndex',
	COLUMN_ACTIVE_NAME = 'columnActiveName',
	MEDIA_PLAYING = 'mediaPlaying',
}

const green = combineRgb(0, 255, 0)
const yellow = combineRgb(255, 255, 0)
const black = combineRgb(0, 0, 0)

export function getFeedbacks(instance: InstanceBaseExt<MilluminConfig>): CompanionFeedbackDefinitions {
	const trackedLayers: DropdownChoice[] = []

	for (const trackedLayer in instance.mediaLayers) {
		trackedLayers.push({
			id: trackedLayer,
			label: trackedLayer,
		})
	}

	const feedbacks: { [id in FeedbackId]: CompanionFeedbackDefinition | undefined } = {
		[FeedbackId.PROGRESS_BAR]: {
			type: 'advanced',
			name: 'Media on Layer / Progress Bar',
			description: 'Show a progress bar of media currently playing on layer',
			options: [
				{
					id: 'layer',
					type: 'dropdown',
					choices: trackedLayers,
					label: 'Layer on media',
					default: 'firstByIndex',
				},
				{
					id: 'hideWhenNotRunning',
					type: 'checkbox',
					label: 'Hide when not running',
					default: true,
				},
				{
					id: 'expiringInSeconds',
					type: 'number',
					label: 'Change to expiring color at remaining seconds',
					default: 15,
					min: 0,
					max: 1000,
				},
				{
					type: 'colorpicker',
					label: 'Running color',
					id: 'runningColor',
					default: green,
				},
				{
					type: 'colorpicker',
					label: 'Expiring color',
					id: 'expiringColor',
					default: yellow,
				},
			],
			callback: async (feedback) => {
				const layerKey = feedback.options.layer?.toString() ?? 'firstByIndex'
				const mediaLayer = instance.mediaLayers[layerKey]

				if (!mediaLayer || !feedback.image) {
					return {}
				}

				if (feedback.options.hideWhenNotRunning && mediaLayer.duration === 0) {
					return {}
				}

				const isExpiring = mediaLayer.duration - mediaLayer.elapsedTime < Number(feedback.options.expiringInSeconds)
				const activeColor = isExpiring ? Number(feedback.options.expiringColor) : Number(feedback.options.runningColor)

				const barOptions: OptionsBar = {
					width: feedback.image.width,
					height: feedback.image.height,
					colors: [{ size: 100, color: activeColor, background: activeColor, backgroundOpacity: 64 }],
					barLength: 62,
					barWidth: 8,
					value: mediaLayer.duration > 0 ? 100 - (100 / mediaLayer.duration) * mediaLayer.elapsedTime : 0,
					type: 'horizontal',
					offsetX: 5,
					offsetY: feedback.image.height > 58 ? 62 : 48,
					opacity: 255,
				}

				return {
					imageBuffer: graphics.bar(barOptions),
				}
			},
		},
		[FeedbackId.COLUMN_ACTIVE_INDEX]: {
			type: 'boolean',
			name: 'Column / Active by Index',
			description: 'Change button style if the specified column index is currently active',
			defaultStyle: {
				bgcolor: green,
				color: black,
			},
			options: [options.index],
			callback: (feedback) => {
				return instance.currentColumnIndex === Number(feedback.options.index)
			},
		},
		[FeedbackId.COLUMN_ACTIVE_NAME]: {
			type: 'boolean',
			name: 'Column / Active by Name',
			description: 'Change button style if the specified column name is currently active',
			defaultStyle: {
				bgcolor: green,
				color: black,
			},
			options: [options.name],
			callback: (feedback) => {
				return Boolean(feedback.options.name) && instance.currentColumnName === feedback.options.name
			},
		},
		[FeedbackId.MEDIA_PLAYING]: {
			type: 'boolean',
			name: 'Media on Layer / Is Playing',
			description: 'Change button style when media is currently playing on the selected layer',
			defaultStyle: {
				bgcolor: green,
				color: black,
			},
			options: [
				{
					id: 'layer',
					type: 'dropdown',
					choices: trackedLayers,
					label: 'Layer',
					default: 'firstByIndex',
				},
			],
			callback: (feedback) => {
				const layerKey = feedback.options.layer?.toString() ?? 'firstByIndex'
				return Boolean(instance.mediaLayers[layerKey]?.isPlaying)
			},
		},
	}

	return feedbacks
}
