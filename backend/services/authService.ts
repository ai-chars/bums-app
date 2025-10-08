import { createUser } from '../db';
import { Keypair } from '@solana/web3.js';

export const generateAnonymousUser = async () => {
    const keypair = Keypair.generate();
    const walletAddress = keypair.publicKey.toString();
    await createUser(walletAddress);
    return walletAddress;
};
