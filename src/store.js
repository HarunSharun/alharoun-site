import { create } from 'zustand'
import { defaultSelection, toggleOption } from './configurator.js'

// The visitor's Build page choices: { [groupId]: [optionId, ...] } (see src/configurator.js).
export const useBuild = create((set) => ({
  selected: defaultSelection(),
  toggle: (optionId) => set((s) => ({ selected: toggleOption(s.selected, optionId) })),
  setSelected: (selected) => set({ selected }),
}))
