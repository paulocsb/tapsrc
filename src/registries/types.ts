export interface RegistryClient {
  getRepoUrl(packageName: string): Promise<string | null>
}
