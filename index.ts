import { InstanceBase, runEntrypoint, SomeCompanionConfigField } from '@companion-module/base'
import { getConfigFields, MilluminConfig } from './config'
import { getActions } from './actions'
import { FeedbackId, getFeedbacks } from './feedback'
import { GetPresetList } from './presets'
import { initVariables, updateVariables } from './variables'
import { OSC, OSCResponse } from './osc'
import { UpgradeV2ToV3 } from './upgrades'
import { InstanceBaseExt, MediaLayer, sanitizeName } from './utils'

class MilluminInstance extends InstanceBase<MilluminConfig> implements InstanceBaseExt<MilluminConfig> {
	public config: MilluminConfig = {
		label: '',
		host: '',
		tx_port: 0,
		rx_port: 0,
		timeLayerName: '',
		trackMultipleLayers: false,
	}

	public OSC: OSC | null = null
	public currentColumnIndex = 0
	public currentColumnName: string | null = ''
	public previousColumnName: string | null = ''
	public nextColumnName: string | null = ''
	public mediaLayers: { [id: string]: MediaLayer } = {}

	constructor(internal: unknown) {
		super(internal)
		this.instanceOptions.disableVariableValidation = true
	}

	public async configUpdated(config: MilluminConfig): Promise<void> {
		this.config = config
		this.saveConfig(config)
		this.log('info', 'changing config!')
		if (this.OSC) this.OSC.destroy()
		this.OSC = new OSC(this)
		this.updateInstance()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return getConfigFields()
	}

	public async init(config: MilluminConfig): Promise<void> {
		this.log('info', `Welcome, Millumin module is being initialized`)
		await this.configUpdated(config)
	}

	async destroy(): Promise<void> {
		this.log('debug', `Instance destroyed: ${this.id}`)
		this.OSC?.destroy()
	}

	public updateInstance(): void {
		this.mediaLayers = {
			firstByIndex: {
				elapsedTime: 0,
				duration: 0,
				mediaIndex: 0,
				isPlaying: false,
			},
		}

		if (this.config.timeLayerName !== '') {
			if (this.config.trackMultipleLayers) {
				const names = this.config.timeLayerName
					.split(',')
					.map((n) => sanitizeName(n))
					.filter((n) => n !== '')
				for (const name of names) {
					this.mediaLayers[name] = {
						elapsedTime: 0,
						duration: 0,
						mediaIndex: 0,
						isPlaying: false,
					}
				}
			} else {
				const safeName = sanitizeName(this.config.timeLayerName)
				if (safeName !== '') {
					this.mediaLayers[safeName] = {
						elapsedTime: 0,
						duration: 0,
						mediaIndex: 0,
						isPlaying: false,
					}
				}
			}
		}

		initVariables(this)
		updateVariables(this)

		this.setActionDefinitions(getActions(this))
		this.setFeedbackDefinitions(getFeedbacks(this))
		this.setPresetDefinitions(GetPresetList())
	}

	public initVariables(): void {
		initVariables(this)
	}

	public updateVariablesValues(): void {
		updateVariables(this)
	}
	public receiveOSCResponse(data: OSCResponse): void {
		const address = data.address.toString()

		if (address === '/millumin/board/launchedColumn' && 0 < data.args.length) {
			this.currentColumnIndex = data.args[0].value
			this.currentColumnName = 1 < data.args.length ? data.args[1].value : ''
			this.updateVariablesValues()
			this.checkFeedbacks(FeedbackId.COLUMN_ACTIVE_INDEX, FeedbackId.COLUMN_ACTIVE_NAME)
		} else if (address === '/millumin/board/stoppedColumn' && 0 < data.args.length) {
			if (this.currentColumnIndex === data.args[0].value) {
				this.currentColumnIndex = 0
				this.currentColumnName = ''
				this.previousColumnName = ''
				this.nextColumnName = ''
				this.updateVariablesValues()
				this.checkFeedbacks(FeedbackId.COLUMN_ACTIVE_INDEX, FeedbackId.COLUMN_ACTIVE_NAME)
			}
		} else if (
			address === '/millumin/info' &&
			6 <= data.args.length &&
			data.args[0].value === 'board/launchedColumn'
		) {
			this.previousColumnName = data.args[2].value
			this.nextColumnName = data.args[4].value
			this.updateVariablesValues()
		} else if (address.startsWith('/millumin/index:1/media')) {
			this.updateMediaLayer(address, 'firstByIndex', data.args)
		} else if (address.startsWith('/millumin/layer:')) {
			const addressParts = address.split('/')
			const layerPart = addressParts[2]
			if (layerPart && layerPart.includes(':')) {
				const rawLayerName = layerPart.split(':', 2)[1]
				const layerName = sanitizeName(rawLayerName)
				if (!this.mediaLayers[layerName]) {
					this.mediaLayers[layerName] = {
						mediaIndex: 0,
						elapsedTime: 0,
						duration: 0,
						isPlaying: false,
					}
					initVariables(this)
					this.setFeedbackDefinitions(getFeedbacks(this))
				}
				this.updateMediaLayer(address, layerName, data.args)
			}
		}
	}

	public updateMediaLayer(address: string, layerName: string, args: { type: string; value: any }[]): void {
		const layer = this.mediaLayers[layerName]
		if (!layer) return

		if (address.endsWith('/media/time') && 2 <= args.length) {
			layer.elapsedTime = args[0].value
			layer.duration = args[1].value
			layer.isPlaying = true
		} else if (address.endsWith('/mediaStarted') && 1 <= args.length) {
			layer.mediaIndex = args[1]?.value ?? args[0]?.value ?? 0
			layer.elapsedTime = 0
			layer.duration = 3 <= args.length ? args[2].value : 0
			layer.isPlaying = true
		} else if (address.endsWith('/mediaStopped') && 1 <= args.length) {
			const stoppedIndex = args[1]?.value ?? args[0]?.value
			if (layer.mediaIndex === stoppedIndex || stoppedIndex === undefined) {
				layer.elapsedTime = 0
				layer.duration = 0
				layer.isPlaying = false
			}
		} else if (address.endsWith('/mediaPaused')) {
			layer.isPlaying = false
		}

		this.updateVariablesValues()
		this.checkFeedbacks(FeedbackId.PROGRESS_BAR, FeedbackId.MEDIA_PLAYING)
	}
}

runEntrypoint(MilluminInstance, [UpgradeV2ToV3])
