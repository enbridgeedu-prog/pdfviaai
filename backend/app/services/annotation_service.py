import json
from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.database import Annotation as AnnotationModel, Document as DocumentModel
from app.models.schemas import AnnotationCreate, AnnotationUpdate

class AnnotationService:
    @staticmethod
    def create_annotation(db: Session, annotation: AnnotationCreate) -> AnnotationModel:
        db_annotation = AnnotationModel(
            type=annotation.type,
            data=json.dumps(annotation.data),
            page=annotation.page,
            document_id=annotation.document_id
        )
        db.add(db_annotation)
        db.commit()
        db.refresh(db_annotation)
        return db_annotation

    @staticmethod
    def get_annotations_by_document(db: Session, document_id: str, page: Optional[int] = None) -> List[AnnotationModel]:
        query = db.query(AnnotationModel).filter(AnnotationModel.document_id == document_id)
        if page is not None:
            query = query.filter(AnnotationModel.page == page)
        return query.all()

    @staticmethod
    def update_annotation(db: Session, annotation_id: int, annotation: AnnotationUpdate) -> Optional[AnnotationModel]:
        db_annotation = db.query(AnnotationModel).filter(AnnotationModel.id == annotation_id).first()
        if db_annotation:
            if annotation.data is not None:
                db_annotation.data = json.dumps(annotation.data)
            db.commit()
            db.refresh(db_annotation)
        return db_annotation

    @staticmethod
    def delete_annotation(db: Session, annotation_id: int) -> bool:
        db_annotation = db.query(AnnotationModel).filter(AnnotationModel.id == annotation_id).first()
        if db_annotation:
            db.delete(db_annotation)
            db.commit()
            return True
        return False

    @staticmethod
    def delete_annotations_by_document(db: Session, document_id: str, page: Optional[int] = None) -> int:
        query = db.query(AnnotationModel).filter(AnnotationModel.document_id == document_id)
        if page is not None:
            query = query.filter(AnnotationModel.page == page)
        count = query.count()
        query.delete()
        db.commit()
        return count
