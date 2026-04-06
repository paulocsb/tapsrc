export interface VersionDetector {
  detect(packageName: string, projectDir: string): Promise<string | null>
}
