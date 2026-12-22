export type FileNode = {
  id: string
  name: string
  kind: 'file'
  /** Stable handle-backed identity when this Explorer view resolves a Document. */
  documentId?: string
}

export type DirectoryNode = {
  id: string
  name: string
  kind: 'directory'
  children: TreeNode[]
}

export type TreeNode = FileNode | DirectoryNode

export const isDirectoryNode = (node: TreeNode): node is DirectoryNode =>
  node.kind === 'directory'
