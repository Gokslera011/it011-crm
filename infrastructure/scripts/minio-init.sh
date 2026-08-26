#!/bin/sh
# =============================================================================
# Inicijalizacija MinIO bucket-a za development okruzenje.
# =============================================================================
# 09-DEPLOYMENT-AND-ENVIRONMENTS.md par. 27: odvojen bucket po okruzenju.
# 08-SECURITY-AND-OPERATIONS.md par. 24: bucket NIJE javno dostupan.
# =============================================================================
set -eu

MINIO_ALIAS="local"
ENDPOINT="${OBJECT_STORAGE_ENDPOINT:-http://minio:9000}"
BUCKET="${OBJECT_STORAGE_BUCKET:-it011-crm-dev}"

echo "Cekam da MinIO postane dostupan na ${ENDPOINT} ..."
until mc alias set "${MINIO_ALIAS}" "${ENDPOINT}" "${MINIO_ROOT_USER}" "${MINIO_ROOT_PASSWORD}" >/dev/null 2>&1; do
	sleep 2
done

if mc ls "${MINIO_ALIAS}/${BUCKET}" >/dev/null 2>&1; then
	echo "Bucket ${BUCKET} vec postoji."
else
	mc mb "${MINIO_ALIAS}/${BUCKET}"
	echo "Kreiran bucket ${BUCKET}."
fi

# Bucket ostaje privatan. Ne postavljati public policy.
mc anonymous set none "${MINIO_ALIAS}/${BUCKET}" >/dev/null 2>&1 || true

# Verzionisanje olaksava oporavak od slucajnog prepisivanja.
mc version enable "${MINIO_ALIAS}/${BUCKET}" >/dev/null 2>&1 || true

echo "MinIO inicijalizacija zavrsena."
