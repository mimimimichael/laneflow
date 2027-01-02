import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'

/** Vue examples in the docs compile: script setup and template, without errors. */
const dir = import.meta.dirname
describe('Vue docs examples', () => {
  const files = (readdirSync(dir, { recursive: true }) as string[])
    .filter((file) => file.endsWith('.vue'))
    .sort()
  it('finds the examples', () => {
    expect(files.length).toBeGreaterThanOrEqual(4)
  })
  for (const file of files) {
    it(`${file} compiles`, () => {
      const source = readFileSync(join(dir, file), 'utf8')
      const { descriptor, errors } = parse(source, { filename: file })
      expect(errors).toEqual([])
      const script = compileScript(descriptor, { id: file, inlineTemplate: true })
      expect(script.content).toContain('@laneflow/vue')
      const template = compileTemplate({
        id: file,
        filename: file,
        source: descriptor.template?.content ?? '',
        compilerOptions: { isTS: true, bindingMetadata: script.bindings ?? {} },
      })
      expect(template.errors).toEqual([])
    })
  }
})
