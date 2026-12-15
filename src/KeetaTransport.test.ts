import { describe, it, expect } from 'vitest';
import Transport from '@ledgerhq/hw-transport';
import { lib } from '@keetanetwork/keetanet-client';
import { KeetaTransport } from './KeetaTransport';
import { INDEX_SIZE } from './constants';
import { Algorithm } from './types';

class MockTransport extends Transport {
	readonly sent: Buffer[] = [];

	override send = async (_cla: number, _ins: number, _p1: number, _p2: number, data?: Buffer): Promise<Buffer> => {
		this.sent.push(Buffer.from(data ?? Buffer.alloc(0)));
		return(Buffer.alloc(64));
	};
}

/**
 * Sign a message through a mock transport and return the bytes that
 * would have been streamed to the device (without the index prefix).
 */
async function captureSignMessagePayload(data: Uint8Array, namespace?: string): Promise<Buffer> {
	const mockTransport = new MockTransport();
	const transport = new KeetaTransport(mockTransport);
	await transport.signMessage(0, Algorithm.Secp256k1, data, namespace);

	return(Buffer.concat(mockTransport.sent).subarray(INDEX_SIZE));
}

function expectedNamespaced(namespace: string, message: Uint8Array): Buffer {
	const copy = new Uint8Array(message.byteLength);
	copy.set(message);
	return(Buffer.from(lib.Utils.DomainSeparation.applyNamespace(namespace, copy.buffer)));
}

describe('KeetaTransport', () => {
	describe('signMessage', () => {
		const namespace = 'test-namespace';

		it('should namespace only the bytes of a subarray view', async () => {
			const backing = new Uint8Array([0xaa, 0xaa, 0x68, 0x69, 0xbb, 0xbb]);
			const message = backing.subarray(2, 4);

			const payload = await captureSignMessagePayload(message, namespace);
			expect(payload).toEqual(expectedNamespaced(namespace, message));
		});

		it('should namespace only the bytes of a pooled Buffer', async () => {
			const message = Buffer.from('hello');

			const payload = await captureSignMessagePayload(message, namespace);
			expect(payload).toEqual(expectedNamespaced(namespace, message));
		});

		it('should send the message unchanged without a namespace', async () => {
			const backing = new Uint8Array([0xaa, 0x68, 0x69, 0xbb]);
			const message = backing.subarray(1, 3);

			const payload = await captureSignMessagePayload(message);
			expect(payload).toEqual(Buffer.from(message));
		});
	});
});
