// Contract for the next stage; no browser storage is presented as shared comments.
export interface CommentAnchor {
  projectId: string;
  versionId: string;
  screenId: string;
  elementId: string;
  x: number;
  y: number;
  context: Record<string, string>;
}
export interface PrototypeComment {
  id: string;
  anchor: CommentAnchor;
  authorId: string;
  text: string;
  status: "open" | "resolved";
  createdAt: string;
}
export interface CommentRepository {
  list(projectId: string, versionId: string): Promise<PrototypeComment[]>;
  create(comment: PrototypeComment): Promise<void>;
  resolve(id: string): Promise<void>;
}
