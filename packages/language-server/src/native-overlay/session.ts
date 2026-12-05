import { readFileSync } from "node:fs";
import type { ProjectTypings } from "@tatzeroko/core";
import { createConfigOverlay, parseJsonc } from "./config";
import {
	createNativeApi,
	type NativeApi,
	type NativeProject,
} from "./native-api";
import type { OverlayContext, OverlayState } from "./types";
import { createVirtualFileSystem } from "./virtual-fs";

/**
 * The compiler's project for a config file, from a snapshot that includes
 * every change since the last one. Starts a session for the config on first
 * use.
 *
 * Only one session is kept up to date: when declarations change or a new
 * session starts, the others are closed rather than invalidated, as they are
 * cheap to start again.
 *
 * Undefined when the sessions are closed while it runs, after a timeout, new
 * modules or disposal, so that no answer comes from a session that no longer
 * counts and no session is kept that was started for one.
 */
export const getProject = async (
	context: OverlayContext,
	configFile: string,
	typings: ProjectTypings,
): Promise<NativeProject | undefined> => {
	const { state } = context;
	const generation = state.generation;

	let api = state.sessions.get(configFile);
	const isNewSession = api === undefined;
	if (!api) {
		api = await startSession(context, configFile, typings);
		if (!api) {
			return undefined;
		}
		if (state.generation !== generation) {
			closeSession(api);
			return undefined;
		}
		state.sessions.set(configFile, api);
	}

	const shouldInvalidateAll = isNewSession || state.isStale;
	if (shouldInvalidateAll) {
		closeOtherSessions(state, configFile);
	}

	// Taken before the await: changes that arrive during it belong to the next
	// snapshot. A failure closes every session and marks them stale, so the
	// next snapshot starts from scratch and nothing taken here is lost.
	const changedFiles = [...state.changedFiles];
	state.changedFiles.clear();
	state.isStale = false;

	const snapshot = await api.updateSnapshot({
		...(isNewSession ? { openProjects: [configFile] } : {}),
		fileChanges: shouldInvalidateAll
			? { invalidateAll: true }
			: { changed: changedFiles },
	});
	if (state.generation !== generation) {
		return undefined;
	}

	return snapshot.getProject(configFile);
};

/**
 * Starts a compiler session whose config maps Tatzeroko's modules to their
 * virtual declarations. Undefined when TypeScript 7 is unusable or the config
 * cannot be read.
 */
const startSession = async (
	{ options, state }: OverlayContext,
	configFile: string,
	typings: ProjectTypings,
): Promise<NativeApi | undefined> => {
	let configOverlay: string | undefined;

	const fileSystem = createVirtualFileSystem({
		state,
		projectRoot: typings.root,
		configFile,
		getConfigOverlay: () => configOverlay,
		openText: options.openText,
	});
	const api = await createNativeApi(
		options.typescript,
		typings.root,
		fileSystem,
	);
	if (!api) {
		return undefined;
	}

	try {
		// The overlay does not exist yet, so this parses the user's config as it
		// is on disk, with paths resolved the way TypeScript resolves them.
		const { options: parsedOptions } = await api.parseConfigFile(configFile);

		const userConfig = parseJsonc(readFileSync(configFile, "utf8"));
		if (!userConfig) {
			closeSession(api);
			return undefined;
		}

		configOverlay = createConfigOverlay(
			userConfig,
			typings,
			parsedOptions.paths,
		);
		return api;
	} catch (error) {
		closeSession(api);
		throw error;
	}
};

const closeSession = (api: NativeApi) => {
	// Closing is best effort: the session is abandoned either way.
	void api.close().catch(() => undefined);
};

const closeOtherSessions = (state: OverlayState, configFile: string) => {
	for (const [otherConfigFile, api] of state.sessions) {
		if (otherConfigFile !== configFile) {
			state.sessions.delete(otherConfigFile);
			closeSession(api);
		}
	}
};

/**
 * Closes every session. The next query starts afresh, and work still running
 * against a closed session finds the generation changed.
 */
export const closeAllSessions = (state: OverlayState): void => {
	for (const api of state.sessions.values()) {
		closeSession(api);
	}
	state.sessions.clear();
	state.isStale = true;
	state.generation++;
};
