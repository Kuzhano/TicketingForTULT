import { useState, useEffect, useCallback } from 'react';
import {
  getActiveUser,
  getTickets,
  updateTicketStatusByAdmin,
  updateTicketStatusByTechnician,
} from '../utils/api';

export default function useTickets() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const dataApi = await getTickets();
      setTickets(dataApi);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memuat data tiket.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  async function ubahStatus(id, statusBaru, alasanPenolakan = '') {
    const activeUser = getActiveUser();
    const tiket = tickets.find((item) => String(item.id) === String(id));

    if (!tiket || !activeUser) return false;

    if (
      tiket.status === 'Selesai' &&
      statusBaru === 'Diproses' &&
      !alasanPenolakan.trim()
    ) {
      return false;
    }

    try {
      let updated;
      if (activeUser.role === 'admin') {
        updated = await updateTicketStatusByAdmin(id, {
          status: statusBaru,
          ...(alasanPenolakan.trim()
            ? { alasanPenolakan: alasanPenolakan.trim() }
            : {}),
        });
      } else if (activeUser.role === 'teknisi') {
        updated = await updateTicketStatusByTechnician(id, {
          status: statusBaru,
        });
      } else {
        return false;
      }

      setTickets((sebelumnya) =>
        sebelumnya.map((item) =>
          String(item.id) === String(id) ? updated : item
        )
      );
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan status.'
      );
      return false;
    }
  }

  return {
    tickets,
    loading,
    error,
    reload,
    ubahStatus,
  };
}
